import { ConstraintError } from 'helpful-errors';

/**
 * .what = the error for an ask to aws sso whose tls handshake failed on a cert this box does not
 *         trust
 * .why = behind a proxy that inspects tls, the cure is a ca bundle, never the network; a hint that
 *        names only `HTTPS_PROXY` sends the human the wrong way
 *
 * .note = keyrack reads `AWS_CA_BUNDLE` and never the `ca_bundle` key of a profile (fulcrum F18),
 *         so the hint names both: a profile that leans on the key must move it to the env
 */
export const asAwsSsoOidcUntrustedError = (input: {
  /** which ask failed: the start of a login, or the redeem of its code */
  ask: 'start' | 'redeem';
  profileName: string;
  region: string;
  error: Error | null;
}): ConstraintError<{
  profileName: string;
  region: string;
  hint: string;
  cause: Error | undefined;
}> =>
  new ConstraintError(
    input.ask === 'start'
      ? 'aws sso could not be trusted to start a device login, over tls'
      : 'aws sso could not be trusted to redeem the device code, over tls',
    {
      profileName: input.profileName,
      region: input.region,
      hint: 'point AWS_CA_BUNDLE at the ca of any proxy that inspects tls; keyrack reads no ca_bundle key of a profile, so set the env var, then re-run',
      cause: input.error ?? undefined,
    },
  );
