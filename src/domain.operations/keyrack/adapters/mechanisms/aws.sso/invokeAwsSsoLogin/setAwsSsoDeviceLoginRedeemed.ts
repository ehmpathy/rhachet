import { UnexpectedCodePathError } from 'helpful-errors';
import { addDuration, asIsoTimeStamp, type IsoTimeStamp } from 'iso-time';

import {
  type AwsSsoDeviceLogin,
  type AwsSsoDeviceLoginSlot,
  type AwsSsoDeviceLoginStamp,
  daoAwsSsoDeviceLogin,
} from '@src/access/daos/daoAwsSsoDeviceLogin';
import { daoAwsSsoTokenCache } from '@src/access/daos/daoAwsSsoTokenCache';
import { getClockNow } from '@src/infra/getClockNow';

import { sdkAwsSsoOidc } from '../sdkAwsSsoOidc';
import { asAwsSsoDeviceIntervalNext } from './asAwsSsoDeviceIntervalNext';
import { asAwsSsoDevicePriorEndedCause } from './asAwsSsoDevicePriorEndedCause';
import type { AwsSsoDevicePriorEndedCause } from './asAwsSsoDevicePriorEndedLine';
import { asAwsSsoDeviceRedeemDisposition } from './asAwsSsoDeviceRedeemDisposition';
import { asAwsSsoDeviceRedeemError } from './asAwsSsoDeviceRedeemError';
import {
  type AwsSsoDeviceRedeemOutcome,
  asAwsSsoDeviceRedeemOutcome,
} from './asAwsSsoDeviceRedeemOutcome';
import { asAwsSsoTokenCacheContent } from './asAwsSsoTokenCacheContent';
import { asAwsSsoTokenWriteError } from './asAwsSsoTokenWriteError';

/**
 * .what = ask aws once for the token of a claimed device record, and act on the answer
 * .why = the re-run redeems; one ask per claim, so aws is asked at most once per interval however
 *        many callers re-run at once
 *
 * .note = the caller owns the redeem claim (`findsertRedeemClaim`); this call always lets it go:
 *         the record returns to the slot while the login lives, and is removed once it ends
 * .note = the token, the device code, and the client secret are never printed nor put in an error
 * .note = no login policy here: whether a live code is worth a keep is the caller's to judge
 * .returns
 *   - `approved` — the token file is written where every aws reader looks
 *   - `alive` — not yet approved; the record in the slot now
 *   - `superseded` — a peer claimed the slot and has no record yet; the caller reads the slot again
 *   - `ended` — aws can no longer redeem the code; a fresh one must follow
 */
export const setAwsSsoDeviceLoginRedeemed = async (input: {
  profileName: string;
  slot: AwsSsoDeviceLoginSlot;
  /** the stamp of the redeem claim this caller took; only that claim is let go */
  claim: AwsSsoDeviceLoginStamp;
  record: AwsSsoDeviceLogin;
  /** where every aws reader looks for the token; the caller derives it once, for the check too */
  tokenPath: string;
}): Promise<
  | { status: 'approved' }
  | {
      status: 'alive';
      found: {
        record: AwsSsoDeviceLogin;
        stamp: AwsSsoDeviceLoginStamp;
      };
    }
  | { status: 'superseded' }
  | { status: 'ended'; cause: AwsSsoDevicePriorEndedCause }
> => {
  const askedAt = getClockNow();
  const answer = await getOneDeviceTokenAnswer({ record: input.record });

  // judge the answer; a throw in the judgement is kept, so the claim is still let go below
  const verdict = getOneRedeemVerdictOrThrown({ ...input, answer, askedAt });

  // let the claim go, exactly once, as the disposition of the outcome says
  const disposition = asAwsSsoDeviceRedeemDisposition({
    outcome: verdict.outcome,
  });
  if (disposition === 'drop') {
    daoAwsSsoDeviceLogin.delRedeemClaim({
      slot: input.slot,
      stamp: input.claim,
    });
    if (verdict.then.status === 'thrown') throw verdict.then.error;
    if (verdict.then.status === 'alive')
      throw new UnexpectedCodePathError('a live code was judged to drop', {
        outcome: verdict.outcome,
      });
    return verdict.then;
  }
  const returned = daoAwsSsoDeviceLogin.setRedeemReturned({
    slot: input.slot,
    claim: input.claim,
    record: verdict.record,
  });
  if (verdict.then.status === 'thrown') throw verdict.then.error;
  if (verdict.then.status !== 'alive')
    throw new UnexpectedCodePathError('an ended code was judged to return', {
      outcome: verdict.outcome,
    });

  // not yet approved: the record is back, with the time of the ask and any longer interval
  if (returned.returned)
    return {
      status: 'alive',
      found: { record: verdict.record, stamp: returned.stamp },
    };

  // a peer took the slot meanwhile: its code is the one to show, never ours; with no record of
  // the peer's yet, the caller reads the slot again, never shows a code that is gone
  const found = daoAwsSsoDeviceLogin.getOne(input.slot);
  if (found.status === 'found')
    return {
      status: 'alive',
      found: { record: found.record, stamp: found.stamp },
    };
  return { status: 'superseded' };
};

type DeviceTokenAnswer = Awaited<ReturnType<typeof getOneDeviceTokenAnswer>>;

/**
 * .what = what one answer of aws means for the claim: its outcome, the record a return would put
 *         back, and what the call then says
 */
type RedeemVerdict = {
  outcome: AwsSsoDeviceRedeemOutcome | 'approved' | 'unknown';
  record: AwsSsoDeviceLogin;
  then:
    | { status: 'approved' }
    | { status: 'ended'; cause: AwsSsoDevicePriorEndedCause }
    | { status: 'alive' }
    | { status: 'thrown'; error: unknown };
};

/**
 * .what = judge the answer, and never throw: a throw in the judgement becomes a verdict that
 *         returns the code, so the caller still lets its claim go before the error surfaces
 * .why = a claim left in place keeps the secret until a peer reaps it; one settle after every
 *        judgement, whatever it met, keeps [i003] by structure
 *
 * .note = the error is kept whole and rethrown by the caller, never hidden (rule.forbid.failhide)
 */
const getOneRedeemVerdictOrThrown = (
  input: Parameters<typeof setAwsSsoDeviceLoginRedeemed>[0] & {
    answer: DeviceTokenAnswer;
    askedAt: IsoTimeStamp;
  },
): RedeemVerdict => {
  try {
    return getOneRedeemVerdict(input);
  } catch (error) {
    return {
      outcome: 'unknown',
      record: input.record,
      then: { status: 'thrown', error },
    };
  }
};

/**
 * .what = what one answer of aws means for the claim
 */
const getOneRedeemVerdict = (
  input: Parameters<typeof setAwsSsoDeviceLoginRedeemed>[0] & {
    answer: DeviceTokenAnswer;
    askedAt: IsoTimeStamp;
  },
): RedeemVerdict => {
  // approved: write the token where `aws sso login` would; the approval is used either way
  if (input.answer.token)
    return {
      outcome: 'approved',
      record: input.record,
      then: setTokenOfApproval({ ...input, token: input.answer.token }),
    };

  // an answer this does not know is a defect, never cast (rule.forbid.failhide)
  const outcome = asAwsSsoDeviceRedeemOutcome({ error: input.answer.error });
  if (outcome === null)
    return {
      outcome: 'unknown',
      record: input.record,
      then: { status: 'thrown', error: input.answer.error },
    };

  // a fault: it names who must act
  const error = asAwsSsoDeviceRedeemError({
    outcome,
    profileName: input.profileName,
    record: input.record,
    error: input.answer.error,
  });
  if (error)
    return { outcome, record: input.record, then: { status: 'thrown', error } };

  // the code can no longer be redeemed
  const cause = asAwsSsoDevicePriorEndedCause({ outcome });
  if (cause)
    return { outcome, record: input.record, then: { status: 'ended', cause } };

  // not yet approved: the record goes back with the time of the ask and any longer interval
  return {
    outcome,
    record: {
      ...input.record,
      askedAt: input.askedAt,
      interval: asAwsSsoDeviceIntervalNext({
        interval: input.record.interval,
        outcome,
      }),
    },
    then: { status: 'alive' },
  };
};

/**
 * .what = write the token of an approval where every aws reader looks
 * .returns `approved`, or the error that names who must act when the file cannot be written
 */
const setTokenOfApproval = (input: {
  profileName: string;
  record: AwsSsoDeviceLogin;
  tokenPath: string;
  askedAt: IsoTimeStamp;
  token: NonNullable<DeviceTokenAnswer['token']>;
}): { status: 'approved' } | { status: 'thrown'; error: unknown } => {
  try {
    daoAwsSsoTokenCache.set({
      path: input.tokenPath,
      content: asAwsSsoTokenCacheContent({
        startUrl: input.record.startUrl,
        region: input.record.region,
        accessToken: input.token.accessToken,
        expiresAt: asIsoTimeStamp(
          addDuration(input.askedAt, input.token.expiresIn),
        ),
        refreshToken: input.token.refreshToken,
        clientId: input.record.clientId,
        clientSecret: input.record.clientSecret,
        registrationExpiresAt: input.record.registrationExpiresAt,
      }),
    });
    return { status: 'approved' };
  } catch (error) {
    return {
      status: 'thrown',
      error: asAwsSsoTokenWriteError({
        error,
        profileName: input.profileName,
        path: input.tokenPath,
      }),
    };
  }
};

/**
 * .what = ask aws once for the token of a device record: the token, or the error aws answered
 * .why = "not yet approved" is an answer, not a fault; the caller reads each error by its kind
 */
const getOneDeviceTokenAnswer = async (input: {
  record: AwsSsoDeviceLogin;
}): Promise<
  | {
      token: Awaited<ReturnType<typeof sdkAwsSsoOidc.getOneToken>>;
      error: null;
    }
  | { token: null; error: unknown }
> => {
  try {
    const token = await sdkAwsSsoOidc.getOneToken({
      region: input.record.region,
      clientId: input.record.clientId,
      clientSecret: input.record.clientSecret,
      deviceCode: input.record.deviceCode,
    });
    return { token, error: null };
  } catch (error) {
    // .note = every error is kept for the caller to read by kind; none is hidden here
    return { token: null, error };
  }
};
