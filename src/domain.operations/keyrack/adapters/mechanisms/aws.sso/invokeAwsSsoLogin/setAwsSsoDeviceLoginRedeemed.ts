import { ConstraintError, MalfunctionError } from 'helpful-errors';
import { addDuration, asIsoTimeStamp, now } from 'iso-time';

import {
  type AwsSsoDeviceLogin,
  daoAwsSsoDeviceLogin,
} from '@src/access/daos/daoAwsSsoDeviceLogin';
import { daoAwsSsoTokenCache } from '@src/access/daos/daoAwsSsoTokenCache';
import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';
import { getHomeDir } from '@src/infra/getHomeDir';

import { sdkAwsSsoOidc } from '../sdkAwsSsoOidc';
import type { AwsSsoDevicePriorEndedCause } from './asAwsSsoDevicePriorEndedLine';
import { asAwsSsoDeviceRedeemOutcome } from './asAwsSsoDeviceRedeemOutcome';
import { asAwsSsoTokenCacheContent } from './asAwsSsoTokenCacheContent';
import { asAwsSsoTokenCachePath } from './asAwsSsoTokenCachePath';
import { isAwsSsoDeviceLastGoodPassed } from './isAwsSsoDeviceLastGoodPassed';

/**
 * .what = ask aws once for the token of a claimed device record, and act on the answer
 * .why = the re-run redeems; one ask per claim, so aws is asked at most once per interval however
 *        many callers re-run at once
 *
 * .note = the caller owns the redeem claim (`findsertRedeemClaim`); this call always lets it go:
 *         the record returns to the slot while the login lives, and is removed once it ends
 * .note = the token, the device code, and the client secret are never printed nor put in an error
 * .returns
 *   - `approved` — the token file is written where every aws reader looks
 *   - `alive` — not yet approved; the record is back in the slot, with the time of the ask
 *   - `ended` — the code can no longer be redeemed; a fresh one must follow
 */
export const setAwsSsoDeviceLoginRedeemed = async (input: {
  profileName: string;
  slot: { target: string; configFile: string | null };
  record: AwsSsoDeviceLogin;
  /** a reader waits in this process, so the code is asked for until it expires */
  isLiveReader: boolean;
}): Promise<
  | { status: 'approved' }
  | { status: 'alive'; record: AwsSsoDeviceLogin }
  | { status: 'ended'; cause: AwsSsoDevicePriorEndedCause }
> => {
  const askedAt = now();
  const answer = await sdkAwsSsoOidc
    .getOneToken({
      region: input.record.region,
      clientId: input.record.clientId,
      clientSecret: input.record.clientSecret,
      deviceCode: input.record.deviceCode,
    })
    .then((token) => ({ token, error: null }))
    .catch((error: unknown) => ({ token: null, error }));

  // approved: write the token where `aws sso login` would, then drop the secret
  if (answer.token) {
    const path = asAwsSsoTokenCachePath({
      homeDir: getHomeDir(),
      sessionName: input.record.sessionName,
      startUrl: input.record.startUrl,
    });
    try {
      daoAwsSsoTokenCache.set({
        path,
        content: asAwsSsoTokenCacheContent({
          startUrl: input.record.startUrl,
          region: input.record.region,
          accessToken: answer.token.accessToken,
          expiresAt: asIsoTimeStamp(
            addDuration(askedAt, { seconds: answer.token.expiresInSeconds }),
          ),
          refreshToken: answer.token.refreshToken,
          clientId: input.record.clientId,
          clientSecret: input.record.clientSecret,
          registrationExpiresAt: input.record.registrationExpiresAt,
        }),
      });
    } catch (error) {
      daoAwsSsoDeviceLogin.delRedeemClaim(input.slot);
      throw new ConstraintError(
        'the sso was approved, but its token file could not be written',
        {
          profileName: input.profileName,
          path,
          errno: asErrnoCode({ error }),
          hint: `make ${path} and its dir writable by this user, then re-run; the approval is used, so a fresh code follows`,
        },
      );
    }
    daoAwsSsoDeviceLogin.delRedeemClaim(input.slot);
    return { status: 'approved' };
  }

  // an answer this does not know is a defect, never cast (rule.forbid.failhide)
  const outcome = asAwsSsoDeviceRedeemOutcome({ error: answer.error });
  if (outcome === null) {
    daoAwsSsoDeviceLogin.setRedeemReturned({
      ...input.slot,
      record: input.record,
    });
    throw answer.error;
  }

  // aws could not be asked: the login lives, so the same code returns on the next run
  if (outcome === 'unreachable') {
    daoAwsSsoDeviceLogin.setRedeemReturned({
      ...input.slot,
      record: input.record,
    });
    throw new MalfunctionError(
      'aws sso could not be reached to redeem the device code',
      {
        profileName: input.profileName,
        region: input.record.region,
        hint: 'check the network to aws, then re-run; the same code stays good until it expires',
        cause: answer.error instanceof Error ? answer.error : undefined,
      },
    );
  }

  // the code can no longer be redeemed: drop it, with its secret
  if (outcome !== 'unapproved' && outcome !== 'slowed') {
    daoAwsSsoDeviceLogin.delRedeemClaim(input.slot);
    return { status: 'ended', cause: outcome };
  }

  // not yet approved, and too little life left for one more re-run: a fresh code follows
  // .note = a live reader asks each interval until the code expires, so it needs no margin
  if (
    !input.isLiveReader &&
    isAwsSsoDeviceLastGoodPassed({
      expiresAt: input.record.expiresAt,
      until: now(),
    })
  ) {
    daoAwsSsoDeviceLogin.delRedeemClaim(input.slot);
    return { status: 'ended', cause: 'last-good-passed' };
  }

  // not yet approved: the record returns, with the time of the ask and any longer interval
  const record: AwsSsoDeviceLogin = {
    ...input.record,
    askedAt,
    // RFC 8628 §3.5: a slow down adds 5s to the interval, for this and every later ask
    intervalSeconds:
      outcome === 'slowed'
        ? input.record.intervalSeconds + 5
        : input.record.intervalSeconds,
  };
  daoAwsSsoDeviceLogin.setRedeemReturned({ ...input.slot, record });
  return { status: 'alive', record };
};
