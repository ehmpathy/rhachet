import { ConstraintError } from 'helpful-errors';
import { type IsoDuration, type IsoTimeStamp, sleep } from 'iso-time';

import type { AwsSsoDeviceLoginSlot } from '@src/access/daos/daoAwsSsoDeviceLogin';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { getClockNow } from '@src/infra/getClockNow';
import { getHomeDir } from '@src/infra/getHomeDir';

import { asAwsSsoDeviceAskWaitLine } from './asAwsSsoDeviceAskWaitLine';
import { asAwsSsoDeviceLastGoodAt } from './asAwsSsoDeviceLastGoodAt';
import { asAwsSsoDeviceLoginEventLine } from './asAwsSsoDeviceLoginEventLine';
import { asAwsSsoDeviceLoginSession } from './asAwsSsoDeviceLoginSession';
import { asAwsSsoDeviceTimedOut } from './asAwsSsoDeviceTimedOut';
import { asAwsSsoDeviceWait } from './asAwsSsoDeviceWait';
import { asAwsSsoTokenCachePath } from './asAwsSsoTokenCachePath';
import { AWS_SSO_LOGIN_POLL_MS } from './awsSsoLoginBounds';
import { emitAwsSsoDevicePrompt } from './emitAwsSsoDevicePrompt';
import { genAwsSsoDeviceLogin } from './genAwsSsoDeviceLogin';
import { isAwsSsoDeviceAnswerBeforeRun } from './isAwsSsoDeviceAnswerBeforeRun';
import { isAwsSsoDeviceWaitBoundPassed } from './isAwsSsoDeviceWaitBoundPassed';

/**
 * .what = a device-code login that keyrack runs itself, with no process left behind
 * .why = on a box with no browser, the wait for an approval costs no iron: the first run writes
 *        the device code and exits; a re-run asks aws for the token once
 *
 * .note = a live reader (a tty) waits here, in-process, and asks once per interval until the
 *         approval, or until its bound passes; the wait ends when this call ends
 * .note = no live reader: the prompt renders, and the call returns `detached` with the last good
 *         minute to re-run; an approval made before it is redeemed by that re-run
 * .note = a re-run never says "not yet approved" on an answer older than itself: inside the
 *         interval aws set, it waits out the rest (seconds), then asks once. one ask per interval
 *         stays true, since the redeem claim lets one ask through at a time
 */
export const invokeAwsSsoDeviceLogin = async (input: {
  profileName: string;
  /** the device flow reads the profile's config, so its path is always known here */
  slot: AwsSsoDeviceLoginSlot & { configFile: string };
  isLiveReader: boolean;
  /** how long a live reader waits for the approval */
  timeout: IsoDuration;
  indent: string;
}): Promise<{
  status: 'approved' | 'detached' | 'timedout';
  lastGoodAt: IsoTimeStamp | null;
  /** the code a human approves; null once approved */
  userCode: string | null;
}> => {
  // read the sso session the profile signs into
  const session = asAwsSsoDeviceLoginSession({
    configContent: getFileContentOrNull({ path: input.slot.configFile }) ?? '',
    profileName: input.profileName,
  });
  if (!session)
    throw new ConstraintError(
      'aws profile is not an sso profile; a device-code login needs one',
      {
        profileName: input.profileName,
        configFile: input.slot.configFile,
        hint: `give [profile ${input.profileName}] an sso_session, or an sso_start_url and sso_region`,
      },
    );
  const tokenPath = asAwsSsoTokenCachePath({
    homeDir: getHomeDir(),
    sessionName: session.sessionName,
    startUrl: session.startUrl,
  });

  // .note = deliberate mutation: the login last shown, so each fresh login renders once. keyed on
  //         the device code, which is unique per login; two logins may share a user code
  const shown: { deviceCode: string | null } = { deviceCode: null };
  const since = getClockNow();

  // .note = deliberate loop: each pass redeems when due, then shows, detaches, or waits
  for (;;) {
    // say each event as it is met: why a prior code ended, and a peer's claim waited on (which may
    // stand up to a minute, as after a killed run), so the lines read in the order they occurred
    const { end: login } = await genAwsSsoDeviceLogin({
      profileName: input.profileName,
      slot: input.slot,
      session,
      tokenPath,
      since,
      isLiveReader: input.isLiveReader,
      onEvent: (event) =>
        console.log(
          asAwsSsoDeviceLoginEventLine({
            event,
            until: getClockNow(),
            indent: input.indent,
          }),
        ),
    });

    // approved, by this call or a peer
    if (login.status === 'approved') {
      console.log(`${input.indent}└─ ✓ approved`);
      return { status: 'approved', lastGoodAt: null, userCode: null };
    }

    // show the code, once per login
    if (shown.deviceCode !== login.record.deviceCode) {
      emitAwsSsoDevicePrompt({ record: login.record, indent: input.indent });
      shown.deviceCode = login.record.deviceCode;
    }
    const lastGoodAt = asAwsSsoDeviceLastGoodAt({
      expiresAt: login.record.expiresAt,
    });

    // no live reader, and the last answer predates this run: the sponsor may have approved since, so
    // wait out the interval aws set, then ask once, before the run says "not yet approved"
    const isAnswerOld = isAwsSsoDeviceAnswerBeforeRun({
      askedAt: login.record.askedAt,
      since,
    });
    if (!input.isLiveReader && isAnswerOld) {
      const wait = asAwsSsoDeviceWait({
        record: login.record,
        until: getClockNow(),
        floor: { milliseconds: AWS_SSO_LOGIN_POLL_MS },
      });
      console.log(asAwsSsoDeviceAskWaitLine({ wait, indent: input.indent }));
      await sleep(wait);
      continue;
    }

    // no live reader: exit, and let a re-run redeem
    if (!input.isLiveReader) {
      console.log(`${input.indent}└─ ✋ not yet approved`);
      return {
        status: 'detached',
        lastGoodAt,
        userCode: login.record.userCode,
      };
    }

    // a live reader's bound passed: the record stays, so a re-run may still redeem
    const isBoundPassed = isAwsSsoDeviceWaitBoundPassed({
      since,
      until: getClockNow(),
      timeout: input.timeout,
    });
    if (isBoundPassed) {
      console.log(`${input.indent}└─ ✋ not yet approved`);
      return asAwsSsoDeviceTimedOut({
        record: login.record,
        lastGoodAt,
        until: getClockNow(),
      });
    }

    // a live reader: wait until the next ask is due
    const wait = asAwsSsoDeviceWait({
      record: login.record,
      until: getClockNow(),
      floor: { milliseconds: AWS_SSO_LOGIN_POLL_MS },
    });
    await sleep(wait);
  }
};
