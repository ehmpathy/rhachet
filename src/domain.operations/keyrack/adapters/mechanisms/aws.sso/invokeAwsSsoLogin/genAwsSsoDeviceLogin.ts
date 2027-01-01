import { ConstraintError } from 'helpful-errors';
import { type IsoTimeStamp, sleep } from 'iso-time';

import {
  type AwsSsoDeviceLogin,
  type AwsSsoDeviceLoginSlot,
  type AwsSsoDeviceLoginStamp,
  daoAwsSsoDeviceLogin,
} from '@src/access/daos/daoAwsSsoDeviceLogin';
import { daoAwsSsoLoginInflight } from '@src/access/daos/daoAwsSsoLoginInflight';
import { daoAwsSsoTokenCache } from '@src/access/daos/daoAwsSsoTokenCache';
import { getClockNow } from '@src/infra/getClockNow';

import { asAwsSsoDeviceClaim } from './asAwsSsoDeviceClaim';
import { asAwsSsoDeviceCopyStaleBefore } from './asAwsSsoDeviceCopyStaleBefore';
import type { AwsSsoDeviceLoginSession } from './asAwsSsoDeviceLoginSession';
import type { AwsSsoDevicePriorEndedCause } from './asAwsSsoDevicePriorEndedLine';
import {
  AWS_SSO_DEVICE_SLOT_WAIT_MS,
  AWS_SSO_LOGIN_POLL_MS,
} from './awsSsoLoginBounds';
import { isAwsSsoDeviceAskDue } from './isAwsSsoDeviceAskDue';
import { isAwsSsoDeviceClaimStale } from './isAwsSsoDeviceClaimStale';
import { isAwsSsoDeviceCodeExpired } from './isAwsSsoDeviceCodeExpired';
import { isAwsSsoDeviceReRunTooLate } from './isAwsSsoDeviceReRunTooLate';
import { isAwsSsoDeviceWaitBoundPassed } from './isAwsSsoDeviceWaitBoundPassed';
import { isAwsSsoTokenWrittenSince } from './isAwsSsoTokenWrittenSince';
import { setAwsSsoDeviceLoginRedeemed } from './setAwsSsoDeviceLoginRedeemed';
import { setAwsSsoDeviceLoginStarted } from './setAwsSsoDeviceLoginStarted';

type DeviceLoginEnd =
  | { status: 'approved' }
  | { status: 'live'; record: AwsSsoDeviceLogin };

/**
 * .what = what the login met on its way to an end, told as it happens
 * .why = one channel, in the order found, so the caller says each in the order it occurred
 */
export type AwsSsoDeviceLoginEvent =
  | { kind: 'prior-ended'; cause: AwsSsoDevicePriorEndedCause }
  | {
      kind: 'claim-wait';
      claim: { kind: 'start' | 'redeem'; claimedAt: IsoTimeStamp };
    };

type DeviceLoginInput = {
  profileName: string;
  slot: AwsSsoDeviceLoginSlot;
  session: AwsSsoDeviceLoginSession;
  tokenPath: string;
  /** when this login began; a token written since then is its approval */
  since: IsoTimeStamp;
  /** a reader waits in this process, so the code is asked for until it expires */
  isLiveReader: boolean;
  /**
   * told of each prior code found ended, and once of each peer claim waited on, in the order met;
   * gen prints naught
   */
  onEvent: (event: AwsSsoDeviceLoginEvent) => void;
};

/**
 * .what = one pass over the slot: an end, or a wait before the slot is read again, with the cause
 *         of a prior code this pass found ended
 */
type DeviceLoginStep =
  | { end: DeviceLoginEnd }
  | {
      end: null;
      waitMs: number;
      priorEnded: AwsSsoDevicePriorEndedCause | null;
      /** the peer claim this wait is on, if any */
      claimWaited: ReturnType<typeof asAwsSsoDeviceClaim> | null;
    };

/** the slot changed under this pass; read it again at once */
const STEP_AGAIN: DeviceLoginStep = {
  end: null,
  waitMs: 0,
  priorEnded: null,
  claimWaited: null,
};

/** a prior code ended; read the slot again at once, so a fresh one follows */
const asStepOfPriorEnded = (input: {
  cause: AwsSsoDevicePriorEndedCause;
}): DeviceLoginStep => ({
  end: null,
  waitMs: 0,
  priorEnded: input.cause,
  claimWaited: null,
});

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
 * .note = no line is printed here: each event is told to `onEvent` as it is met, for the caller
 *         to say
 * .returns `approved` once the token file is written, by this call or a peer; else the live record
 */
export const genAwsSsoDeviceLogin = async (
  input: DeviceLoginInput,
): Promise<{ end: DeviceLoginEnd }> => {
  // trust no record until the dir it lives in is proven this user's own
  daoAwsSsoLoginInflight.findsertDir();

  // a copy of the slot a killed run left has a secret in it: it goes once past the claim bound
  daoAwsSsoDeviceLogin.delCopiesIfStale({
    slot: input.slot,
    before: asAwsSsoDeviceCopyStaleBefore({ until: getClockNow() }),
  });

  // a peer's claim may be waited out, then cleared once stale: the slot wait covers both
  // .note = every judgement of the device flow reads one clock, `getClockNow`, so a test that moves
  //         it moves the wait, the claim age, the expiry, and the ask due together
  const waitSince = getClockNow();
  const waitBound = { milliseconds: AWS_SSO_DEVICE_SLOT_WAIT_MS };

  // .note = deliberate mutation: the hash of the last peer claim told, so each claim is told once
  const told: { claimHash: string | null } = { claimHash: null };

  // .note = deliberate loop: each pass ends the login, or clears or waits out what it found
  while (
    !isAwsSsoDeviceWaitBoundPassed({
      since: waitSince,
      until: getClockNow(),
      timeout: waitBound,
    })
  ) {
    const found = daoAwsSsoDeviceLogin.getOne(input.slot);
    const step = await getOneDeviceLoginStep({ ...input, found });
    if (step.end) return { end: step.end };
    if (step.priorEnded)
      input.onEvent({ kind: 'prior-ended', cause: step.priorEnded });
    if (step.claimWaited && step.claimWaited.stamp.hash !== told.claimHash) {
      input.onEvent({
        kind: 'claim-wait',
        claim: {
          kind: step.claimWaited.kind,
          claimedAt: step.claimWaited.claimedAt,
        },
      });
      told.claimHash = step.claimWaited.stamp.hash;
    }
    await sleep(step.waitMs);
  }

  // the slot never came free within the bound
  const paths = daoAwsSsoDeviceLogin.getOnePaths(input.slot);
  throw new ConstraintError(
    'another sso login owns the slot for this sso session',
    {
      profileName: input.profileName,
      target: input.slot.target,
      recordPath: paths.record,
      redeemPath: paths.redeem,
      hint: `wait for it to finish, or, if no keyrack process runs, delete its record and its redeem claim: ${paths.record} and ${paths.redeem}`,
    },
  );
};

/**
 * .what = act on what the slot has: a claim, a record, or none
 */
const getOneDeviceLoginStep = async (
  input: DeviceLoginInput & {
    found: ReturnType<typeof daoAwsSsoDeviceLogin.getOne>;
  },
): Promise<DeviceLoginStep> => {
  if (input.found.status === 'found')
    return getOneStepOfRecord({
      ...input,
      record: input.found.record,
      stamp: input.found.stamp,
    });
  if (input.found.status === 'absent') return getOneStepOfAbsent(input);
  return getOneStepOfClaim({
    ...input,
    claim: asAwsSsoDeviceClaim({ found: input.found }),
  });
};

/**
 * .what = a peer claimed the slot, to start or to redeem: wait it out, or clear it once stale
 */
const getOneStepOfClaim = (
  input: DeviceLoginInput & {
    claim: ReturnType<typeof asAwsSsoDeviceClaim>;
  },
): DeviceLoginStep => {
  const isStale = isAwsSsoDeviceClaimStale({
    claimedAt: input.claim.claimedAt,
    until: getClockNow(),
  });
  if (!isStale)
    return {
      end: null,
      waitMs: AWS_SSO_LOGIN_POLL_MS,
      priorEnded: null,
      claimWaited: input.claim,
    };

  // a stale claim goes only if it is the very claim judged stale, named by its stamp: a fresh
  // claim a peer took since stands, and neither file is touched for the other
  const slotClaim = { slot: input.slot, stamp: input.claim.stamp };
  if (input.claim.kind === 'start') daoAwsSsoDeviceLogin.delClaim(slotClaim);
  if (input.claim.kind === 'redeem')
    daoAwsSsoDeviceLogin.delRedeemClaim(slotClaim);
  return STEP_AGAIN;
};

/**
 * .what = a record: a dead code is dropped; a due ask redeems; else the code lives as is
 *
 * .note = the login policy lives here: whether a live code is too late to keep for a re-run is
 *         judged once, after the redeem returns, since it turns on who waits for the approval
 */
const getOneStepOfRecord = async (
  input: DeviceLoginInput & {
    record: AwsSsoDeviceLogin;
    stamp: AwsSsoDeviceLoginStamp;
  },
): Promise<DeviceLoginStep> => {
  // a dead code is dropped, and a fresh one follows
  // .note = only the record judged goes, by its stamp: a peer's redeem claim in flight, or a fresh
  //         record a peer wrote since, stays
  const isExpired = isAwsSsoDeviceCodeExpired({
    expiresAt: input.record.expiresAt,
    until: getClockNow(),
  });
  if (isExpired) {
    daoAwsSsoDeviceLogin.delRecord({ slot: input.slot, stamp: input.stamp });
    return asStepOfPriorEnded({ cause: 'expired' });
  }

  // an ask not yet due: the code lives as is
  const isDue = isAwsSsoDeviceAskDue({
    askedAt: input.record.askedAt,
    interval: input.record.interval,
    until: getClockNow(),
  });
  if (!isDue) return { end: { status: 'live', record: input.record } };

  // a due ask: claim the redeem of the record judged due, or read the slot again if a peer took it
  // first or handed back a newer one
  const claimed = daoAwsSsoDeviceLogin.findsertRedeemClaim({
    slot: input.slot,
    stamp: input.stamp,
  });
  if (!claimed) return STEP_AGAIN;
  const redeemed = await setAwsSsoDeviceLoginRedeemed({
    profileName: input.profileName,
    slot: input.slot,
    claim: claimed.claim,
    record: claimed.record,
    tokenPath: input.tokenPath,
  });
  if (redeemed.status === 'approved') return { end: { status: 'approved' } };

  // the code ended: a fresh one follows
  if (redeemed.status === 'ended')
    return asStepOfPriorEnded({ cause: redeemed.cause });

  // the hand-back lost to a peer, and the slot has no record to show yet: read it again
  if (redeemed.status === 'superseded') return STEP_AGAIN;

  // not yet approved, and too little life left for one more re-run: a fresh code follows
  // .note = only the record judged goes, by its stamp: a peer that claimed or handed it back
  //         meanwhile redeems it by its own policy
  const isTooLate = isAwsSsoDeviceReRunTooLate({
    isLiveReader: input.isLiveReader,
    expiresAt: redeemed.found.record.expiresAt,
    until: getClockNow(),
  });
  if (isTooLate) {
    daoAwsSsoDeviceLogin.delRecord({
      slot: input.slot,
      stamp: redeemed.found.stamp,
    });
    return asStepOfPriorEnded({ cause: 'last-good-passed' });
  }
  return { end: { status: 'live', record: redeemed.found.record } };
};

/**
 * .what = no login: a peer redeemed one since this call began, or none lives and this call starts one
 */
const getOneStepOfAbsent = async (
  input: DeviceLoginInput,
): Promise<DeviceLoginStep> => {
  // a token newer than this run is there: a peer redeemed a login of this session, whether or not
  // this call saw it first. the path is this session's own, so no other session's token lands there
  const isTokenNew = isAwsSsoTokenWrittenSince({
    writtenAt: daoAwsSsoTokenCache.getOneWrittenAt({ path: input.tokenPath }),
    since: input.since,
  });
  if (isTokenNew) return { end: { status: 'approved' } };

  // claim the slot, then start a login; a peer that claimed first is read on the next pass
  const claimed = daoAwsSsoDeviceLogin.findsertClaim(input.slot);
  if (!claimed.claimed) return STEP_AGAIN;
  const record = await setAwsSsoDeviceLoginStarted({
    profileName: input.profileName,
    slot: input.slot,
    claim: claimed.claim,
    session: input.session,
  });

  // the claim was reaped as stale while aws answered, and a peer took the slot: show its code
  if (!record) return STEP_AGAIN;
  return { end: { status: 'live', record } };
};
