import { ConstraintError, MalfunctionError } from 'helpful-errors';

import type { AwsSsoDeviceLogin } from '@src/access/daos/daoAwsSsoDeviceLogin';

import type { AwsSsoDeviceRedeemOutcome } from './asAwsSsoDeviceRedeemOutcome';
import { asAwsSsoOidcUntrustedError } from './asAwsSsoOidcUntrustedError';

/**
 * .what = the error a redeem outcome ends the call with, or null when the outcome is no fault
 * .why = each fault names who must act and how; the redeem op only judges and settles its claim
 *
 * .note = no secret of the record is put in an error: only its region and start url
 */
export const asAwsSsoDeviceRedeemError = (input: {
  outcome: AwsSsoDeviceRedeemOutcome;
  profileName: string;
  record: Pick<AwsSsoDeviceLogin, 'region' | 'startUrl'>;
  error: unknown;
}): Error | null => {
  const cause = input.error instanceof Error ? input.error : undefined;

  // aws could not be asked: the login lives, so the same code returns on the next run
  if (input.outcome === 'unreachable')
    return new MalfunctionError(
      'aws sso could not be reached to redeem the device code',
      {
        profileName: input.profileName,
        region: input.record.region,
        // the hint reads after the unlock tip's retry, as the cure if the retry fails too
        hint: 'check the network to aws, and any HTTPS_PROXY it needs; the same code stays good until it expires',
        hintAfterRetry: true,
        cause,
      },
    );

  // a cert this box does not trust: the login lives, so the same code returns once the ca is set
  if (input.outcome === 'untrusted')
    return asAwsSsoOidcUntrustedError({
      ask: 'redeem',
      profileName: input.profileName,
      region: input.record.region,
      error: cause ?? null,
    });

  // aws refused the scopes the client was registered with: only the profile can fix them
  if (input.outcome === 'scope-refused')
    return new ConstraintError(
      'aws sso refused the scopes of the device login',
      {
        profileName: input.profileName,
        region: input.record.region,
        startUrl: input.record.startUrl,
        hint: 'check the sso_registration_scopes of the sso-session, then re-run for a fresh code',
        cause,
      },
    );

  // aws refused the ask as malformed: a keyrack defect, which no re-run of this code would cure
  if (input.outcome === 'request-refused')
    return new MalfunctionError('aws sso refused the redeem as malformed', {
      profileName: input.profileName,
      region: input.record.region,
      hint: 'report it as a keyrack defect, with the sso settings of the profile; a re-run starts a fresh code',
      hintAfterRetry: true,
      cause,
    });

  return null;
};
