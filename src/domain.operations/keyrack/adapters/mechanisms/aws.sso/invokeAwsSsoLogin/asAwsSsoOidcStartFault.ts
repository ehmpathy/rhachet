import { asAwsSsoDeviceRedeemOutcome } from './asAwsSsoDeviceRedeemOutcome';

/**
 * .what = cast a fault of the two start asks (RegisterClient, StartDeviceAuthorization) into who
 *         can cure it
 * .why = a start must tell an aws out of reach or a throttle (a re-run may help) from an aws that
 *        refused the session (only the caller can fix the profile); an unknown fault is neither
 *
 * .note = faults
 *   - `unreachable` — no answer from aws (network, a service fault)
 *   - `untrusted` — the tls handshake failed on a cert this box does not trust
 *   - `throttled` — aws asked to slow down
 *   - `refused` — aws named a refusal of the client or the start url
 * .note = an error this does not know is null: the caller rethrows it, never casts it
 *         (rule.forbid.failhide)
 */
export type AwsSsoOidcStartFault =
  | 'unreachable'
  | 'untrusted'
  | 'throttled'
  | 'refused';

const NAMES_OF_REFUSAL = new Set([
  'InvalidRequestException',
  'InvalidClientException',
  'InvalidClientMetadataException',
  'InvalidScopeException',
  'UnauthorizedClientException',
  'AccessDeniedException',
]);

export const asAwsSsoOidcStartFault = (input: {
  error: unknown;
}): AwsSsoOidcStartFault | null => {
  // the transport and server faults read the same as a redeem's
  const outcome = asAwsSsoDeviceRedeemOutcome(input);
  if (outcome === 'unreachable') return 'unreachable';
  if (outcome === 'untrusted') return 'untrusted';
  if (outcome === 'slowed') return 'throttled';

  // a structural read, since an error thrown across a vm realm (e.g. under jest) fails
  // `instanceof Error`
  if (typeof input.error !== 'object' || input.error === null) return null;
  const name = 'name' in input.error ? input.error.name : null;
  if (typeof name === 'string' && NAMES_OF_REFUSAL.has(name)) return 'refused';
  return null;
};
