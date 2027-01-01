import { ConstraintError } from 'helpful-errors';
import { addDuration, type IsoTimeStamp, sleep } from 'iso-time';

import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { getHomeDir } from '@src/infra/getHomeDir';

import { asAwsSsoDeviceLastGoodAt } from './asAwsSsoDeviceLastGoodAt';
import { asAwsSsoDeviceLoginSession } from './asAwsSsoDeviceLoginSession';
import { asAwsSsoTokenCachePath } from './asAwsSsoTokenCachePath';
import { AWS_SSO_LOGIN_POLL_MS } from './awsSsoLoginBounds';
import { emitAwsSsoDevicePrompt } from './emitAwsSsoDevicePrompt';
import { genAwsSsoDeviceLogin } from './genAwsSsoDeviceLogin';

/**
 * .what = a device-code login that keyrack runs itself, with no process left behind
 * .why = on a box with no browser, the wait for an approval costs no iron: the first run writes
 *        the device code and exits; a re-run asks aws for the token once
 *
 * .note = a live reader (a tty) waits here, in-process, and asks once per interval until the
 *         approval, or until its bound passes; the wait ends when this call ends
 * .note = no live reader: the prompt renders, and the call returns `detached` with the last good
 *         minute to re-run; an approval made before it is redeemed by that re-run
 */
export const invokeAwsSsoDeviceLogin = async (input: {
  profileName: string;
  slot: { target: string; configFile: string };
  isLiveReader: boolean;
  timeoutMs: number;
  indent: string;
}): Promise<{
  status: 'approved' | 'detached' | 'timedout';
  lastGoodAt: IsoTimeStamp | null;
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

  // .note = deliberate mutation: the code last shown, so each fresh code renders once
  const shown: { userCode: string | null } = { userCode: null };
  const sinceMs = Date.now();

  // .note = deliberate loop: each pass redeems when due, then shows, detaches, or waits
  for (;;) {
    const login = await genAwsSsoDeviceLogin({
      profileName: input.profileName,
      slot: input.slot,
      session,
      tokenPath,
      sinceMs,
      isLoginSeen: shown.userCode !== null,
      isLiveReader: input.isLiveReader,
      indent: input.indent,
    });

    // approved, by this call or a peer
    if (login.status === 'approved') {
      console.log(`${input.indent}└─ ✓ approved`);
      return { status: 'approved', lastGoodAt: null };
    }

    // show the code, once per code
    if (shown.userCode !== login.record.userCode) {
      emitAwsSsoDevicePrompt({ record: login.record, indent: input.indent });
      shown.userCode = login.record.userCode;
    }
    const lastGoodAt = asAwsSsoDeviceLastGoodAt({
      expiresAt: login.record.expiresAt,
    });

    // no live reader: exit, and let a re-run redeem
    if (!input.isLiveReader) {
      console.log(`${input.indent}└─ ✋ not yet approved`);
      return { status: 'detached', lastGoodAt };
    }

    // a live reader's bound passed: the record stays, so a re-run may still redeem
    if (Date.now() - sinceMs >= input.timeoutMs) {
      console.log(`${input.indent}└─ ✋ not yet approved`);
      return { status: 'timedout', lastGoodAt };
    }

    // a live reader: wait until the next ask is due
    const dueAtMs = Date.parse(
      addDuration(login.record.askedAt ?? login.record.startedAt, {
        seconds: login.record.intervalSeconds,
      }),
    );
    await sleep(Math.max(AWS_SSO_LOGIN_POLL_MS, dueAtMs - Date.now()));
  }
};
