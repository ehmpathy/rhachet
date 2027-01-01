import { ConstraintError } from 'helpful-errors';
import { now, sleep } from 'iso-time';

import {
  type AwsSsoDeviceLogin,
  daoAwsSsoDeviceLogin,
} from '@src/access/daos/daoAwsSsoDeviceLogin';
import { daoAwsSsoLoginInflight } from '@src/access/daos/daoAwsSsoLoginInflight';
import { getFileStatOrNull } from '@src/infra/filesystem/getFileStatOrNull';

import { asAwsSsoDevicePriorEndedLine } from './asAwsSsoDevicePriorEndedLine';
import {
  AWS_SSO_DEVICE_CLAIM_STALE_MS,
  AWS_SSO_LOGIN_POLL_MS,
  AWS_SSO_LOGIN_SLOT_WAIT_MS,
} from './awsSsoLoginBounds';
import { isAwsSsoDeviceAskDue } from './isAwsSsoDeviceAskDue';
import { isAwsSsoLoginClaimStale } from './isAwsSsoLoginClaimStale';
import { setAwsSsoDeviceLoginRedeemed } from './setAwsSsoDeviceLoginRedeemed';
import { setAwsSsoDeviceLoginStarted } from './setAwsSsoDeviceLoginStarted';

/**
 * .what = find the device login of this sso session and redeem it once when an ask is due, or
 *         start one when none lives
 * .why = one code per session per box, and at most one ask of aws per interval: a racer shows the
 *        code a peer started, and waits out a peer's claim, never mints its own
 *
 * .note = a dead code is judged by the clock, with no ask of aws; its record is dropped and a
 *         fresh code follows
 * .note = a claim whose owner died (a killed run) is removed once past AWS_SSO_DEVICE_CLAIM_STALE_MS;
 *         a redeem claim has the secret in it, so it never outlives that bound
 * .returns `approved` once the token file is written, by this call or a peer; else the live record
 */
export const genAwsSsoDeviceLogin = async (input: {
  profileName: string;
  slot: { target: string; configFile: string | null };
  session: { startUrl: string; region: string; sessionName: string | null };
  tokenPath: string;
  sinceMs: number;
  isLoginSeen: boolean;
  isLiveReader: boolean;
  indent: string;
}): Promise<
  { status: 'approved' } | { status: 'live'; record: AwsSsoDeviceLogin }
> => {
  // trust no record until the dir it lives in is proven this user's own
  daoAwsSsoLoginInflight.findsertDir();

  // .note = deliberate mutation: whether this call saw a login, so an absent slot after it reads
  //         as a peer's redeem rather than as a slot to start
  const seen = { isLogin: input.isLoginSeen };
  const deadlineMs =
    Date.now() + AWS_SSO_DEVICE_CLAIM_STALE_MS + AWS_SSO_LOGIN_SLOT_WAIT_MS;

  // .note = deliberate loop: each pass either returns, or clears the obstacle it found
  while (Date.now() < deadlineMs) {
    const found = daoAwsSsoDeviceLogin.getOne(input.slot);

    // a peer claimed the slot, to start or to redeem: wait it out, or clear it once stale
    if (found.status === 'claimed' || found.status === 'redeem-claimed') {
      seen.isLogin = seen.isLogin || found.status === 'redeem-claimed';
      const claimedAtMs =
        found.status === 'claimed' ? found.writtenAtMs : found.claimedAtMs;
      const isStale =
        claimedAtMs === null ||
        isAwsSsoLoginClaimStale({
          ageMs: Date.now() - claimedAtMs,
          staleMs: AWS_SSO_DEVICE_CLAIM_STALE_MS,
        });
      if (isStale) {
        if (found.status === 'claimed') daoAwsSsoDeviceLogin.del(input.slot);
        if (found.status === 'redeem-claimed')
          daoAwsSsoDeviceLogin.delRedeemClaim(input.slot);
        continue;
      }
      await sleep(AWS_SSO_LOGIN_POLL_MS);
      continue;
    }

    // a record: a dead code is dropped; a due ask redeems; else the code lives as is
    if (found.status === 'found') {
      seen.isLogin = true;
      if (Date.parse(now()) >= Date.parse(found.record.expiresAt)) {
        daoAwsSsoDeviceLogin.del(input.slot);
        console.log(
          asAwsSsoDevicePriorEndedLine({
            cause: 'expired',
            indent: input.indent,
          }),
        );
        continue;
      }
      const isDue = isAwsSsoDeviceAskDue({
        askedAt: found.record.askedAt,
        intervalSeconds: found.record.intervalSeconds,
        until: now(),
      });
      if (!isDue) return { status: 'live', record: found.record };
      const claim = daoAwsSsoDeviceLogin.findsertRedeemClaim(input.slot);
      if (!claim) continue;
      const redeemed = await setAwsSsoDeviceLoginRedeemed({
        profileName: input.profileName,
        slot: input.slot,
        record: claim.record,
        isLiveReader: input.isLiveReader,
      });
      if (redeemed.status === 'approved') return { status: 'approved' };
      if (redeemed.status === 'alive')
        return { status: 'live', record: redeemed.record };
      console.log(
        asAwsSsoDevicePriorEndedLine({
          cause: redeemed.cause,
          indent: input.indent,
        }),
      );
      continue;
    }

    // no login: a peer redeemed the one this call saw, or none lives and this call starts one
    const tokenWrittenAtMs =
      getFileStatOrNull({ path: input.tokenPath })?.mtimeMs ?? null;
    if (
      seen.isLogin &&
      tokenWrittenAtMs !== null &&
      tokenWrittenAtMs >= input.sinceMs
    )
      return { status: 'approved' };
    const { record: recordPath } = daoAwsSsoDeviceLogin.getOnePaths(input.slot);
    const { claimed } = daoAwsSsoDeviceLogin.findsertClaim({ recordPath });
    if (!claimed) continue;
    const record = await setAwsSsoDeviceLoginStarted({
      profileName: input.profileName,
      slot: input.slot,
      session: input.session,
    });
    return { status: 'live', record };
  }

  // the slot never came free within the bound
  const paths = daoAwsSsoDeviceLogin.getOnePaths(input.slot);
  throw new ConstraintError(
    'another sso login owns the slot for this sso session',
    {
      profileName: input.profileName,
      target: input.slot.target,
      recordPath: paths.record,
      hint: `wait for it to finish, or, if no keyrack process runs, remove its record: rm ${paths.record} ${paths.redeem}`,
    },
  );
};
