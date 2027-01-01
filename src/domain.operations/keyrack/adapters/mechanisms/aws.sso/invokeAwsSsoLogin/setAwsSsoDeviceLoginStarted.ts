import { ConstraintError, MalfunctionError } from 'helpful-errors';
import { addDuration, asIsoTimeStamp } from 'iso-time';

import {
  type AwsSsoDeviceLogin,
  type AwsSsoDeviceLoginSlot,
  type AwsSsoDeviceLoginStamp,
  daoAwsSsoDeviceLogin,
} from '@src/access/daos/daoAwsSsoDeviceLogin';
import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';
import { getClockNow } from '@src/infra/getClockNow';

import { sdkAwsSsoOidc } from '../sdkAwsSsoOidc';
import type { AwsSsoDeviceLoginSession } from './asAwsSsoDeviceLoginSession';
import { asAwsSsoOidcStartFault } from './asAwsSsoOidcStartFault';
import { asAwsSsoOidcUntrustedError } from './asAwsSsoOidcUntrustedError';

/**
 * .what = start one device-code login over a claimed slot: register a client, start the device
 *         authorization, and write the record a re-run redeems
 * .why = keyrack makes the calls itself, so no process has to stay alive to wait for the approval
 *
 * .note = the caller owns the slot claim, named by its stamp; on any fault that very claim alone is
 *         removed, so the next run starts clean, no half record is left, and a peer's file is
 *         never touched
 * .returns the record, or `null` when the claim was reaped as stale while aws answered and a peer
 *          took the slot; the peer's code is then the one to show
 * .note = a fresh client per login (F2): a registration is cheap, and a reuse would keep a client
 *         secret on disk past the login it served
 * .note = only a fault of the two asks is cast as aws's; a fault of the record write is this box's:
 *         the dir guard's ConstraintError surfaces as thrown, and any other fault is a
 *         MalfunctionError that names the record path and its errno
 */
export const setAwsSsoDeviceLoginStarted = async (input: {
  profileName: string;
  slot: AwsSsoDeviceLoginSlot;
  /** the stamp of the bare claim this caller took; only that claim is written over or let go */
  claim: AwsSsoDeviceLoginStamp;
  session: AwsSsoDeviceLoginSession;
}): Promise<AwsSsoDeviceLogin | null> => {
  const slotClaim = { slot: input.slot, stamp: input.claim };

  // ask aws for a client and a device code
  const asked = await setAwsSsoDeviceCodeIssued(input).catch(
    (error: unknown) => {
      daoAwsSsoDeviceLogin.delClaim(slotClaim);
      throw error;
    },
  );

  // write the record a re-run redeems
  const startedAt = getClockNow();
  const record: AwsSsoDeviceLogin = {
    startedAt,
    expiresAt: asIsoTimeStamp(addDuration(startedAt, asked.device.expiresIn)),
    interval: asked.device.interval,
    askedAt: null,
    verificationUri: asked.device.verificationUri,
    verificationUriComplete: asked.device.verificationUriComplete,
    userCode: asked.device.userCode,
    deviceCode: asked.device.deviceCode,
    clientId: asked.client.clientId,
    clientSecret: asked.client.clientSecret,
    registrationExpiresAt: asked.client.registrationExpiresAt,
    region: input.session.region,
    startUrl: input.session.startUrl,
    sessionName: input.session.sessionName,
  };
  try {
    // the claim was reaped as stale meanwhile: a peer's code is the one the slot shows
    const { written } = daoAwsSsoDeviceLogin.setRecord({
      slot: input.slot,
      claim: input.claim,
      record,
    });
    return written ? record : null;
  } catch (error) {
    const recordPath = daoAwsSsoDeviceLogin.getOnePaths(input.slot).record;

    // the dir guard already names its fix
    if (error instanceof ConstraintError) {
      daoAwsSsoDeviceLogin.delClaim(slotClaim);
      throw error;
    }

    // any other fault of the write is classed here; the same fault may bar the release of the
    // claim too, and then it is named beside the write fault, never thrown in its place
    const { releaseErrno } = delClaimAfterWriteFault(slotClaim);
    throw new MalfunctionError('the device login record could not be written', {
      profileName: input.profileName,
      recordPath,
      errno: asErrnoCode({ error }),
      releaseErrno,
      hint: "check that the runtime dir has room and is this user's own, then re-run",
      cause: error instanceof Error ? error : undefined,
    });
  }
};

/**
 * .what = let go of the starter's claim after a write fault, and return the errno of a release
 *         that failed too
 * .why = a dir this user may not write bars both the record write and the claim release; the write
 *        fault is what the human must read, so the release fault rides beside it
 *
 * .note = the claim then stays until a peer reaps it as stale; it has no secret in it
 * .note = only an errno fault is caught; any other throw surfaces as thrown
 */
const delClaimAfterWriteFault = (input: {
  slot: AwsSsoDeviceLoginSlot;
  stamp: AwsSsoDeviceLoginStamp;
}): { releaseErrno: string | null } => {
  try {
    daoAwsSsoDeviceLogin.delClaim(input);
    return { releaseErrno: null };
  } catch (error) {
    const releaseErrno = asErrnoCode({ error });
    if (releaseErrno === null) throw error;
    return { releaseErrno };
  }
};

/**
 * .what = register a client and start its device authorization, with any fault cast as aws's
 * .why = a caller must learn whether aws was out of reach or refused the session, and what to check
 *
 * .note = out of reach or throttled is a MalfunctionError (exit 1, a re-run may help); a named
 *         refusal is a ConstraintError (exit 2), since only the caller can fix the profile; any
 *         other fault is rethrown as aws threw it
 */
const setAwsSsoDeviceCodeIssued = async (input: {
  profileName: string;
  session: AwsSsoDeviceLoginSession;
}) => {
  try {
    const client = await sdkAwsSsoOidc.setClientRegistration({
      region: input.session.region,
      scopes: input.session.scopes,
    });
    const device = await sdkAwsSsoOidc.setDeviceAuthorization({
      region: input.session.region,
      startUrl: input.session.startUrl,
      clientId: client.clientId,
      clientSecret: client.clientSecret,
    });
    return { client, device };
  } catch (error) {
    // a throw that is no error has no cause to carry; it surfaces as thrown
    if (!(error instanceof Error)) throw error;

    // a fault the cast does not know surfaces as thrown, never cast as a refusal; so does an answer
    // aws should never send, which the sdk's guard already names
    const fault = asAwsSsoOidcStartFault({ error });
    if (!fault) throw error;

    // aws out of reach: a re-run may help, once the network is back
    if (fault === 'unreachable')
      throw new MalfunctionError(
        'aws sso could not be reached to start a device login',
        {
          profileName: input.profileName,
          region: input.session.region,
          startUrl: input.session.startUrl,
          // the hint reads after the unlock tip's retry, as the cure if the retry fails too
          hint: 'check the network to aws, and any HTTPS_PROXY it needs',
          hintAfterRetry: true,
          cause: error,
        },
      );

    // a cert this box does not trust: only the box's ca config can cure it
    if (fault === 'untrusted')
      throw asAwsSsoOidcUntrustedError({
        ask: 'start',
        profileName: input.profileName,
        region: input.session.region,
        error,
      });

    // aws asked to slow down: a re-run a moment later may help
    if (fault === 'throttled')
      throw new MalfunctionError(
        'aws sso throttled the start of a device login',
        {
          profileName: input.profileName,
          region: input.session.region,
          startUrl: input.session.startUrl,
          hint: 'wait a minute before the next re-run',
          hintAfterRetry: true,
          cause: error,
        },
      );

    // aws refused the session: the profile names a start url or a region aws rejects
    throw new ConstraintError('aws sso refused to start a device login', {
      profileName: input.profileName,
      region: input.session.region,
      startUrl: input.session.startUrl,
      hint: 'check the sso_start_url and sso_region of the profile, then re-run',
      cause: error,
    });
  }
};
