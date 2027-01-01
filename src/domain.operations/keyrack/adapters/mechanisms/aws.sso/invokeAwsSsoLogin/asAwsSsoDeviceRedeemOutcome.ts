/**
 * .what = cast the answer of one `CreateToken` ask into what the re-run does next
 * .why = the sdk answers an unredeemable code by a thrown exception, named per RFC 8628; the
 *        orchestrator reads one outcome, never an exception name
 *
 * .note = outcomes
 *   - `unapproved` — the sponsor has not approved yet; show the same code
 *   - `slowed` — aws asks for a longer interval (+5s, RFC 8628 §3.5); show the same code
 *   - `expired` — the code died; a fresh one follows
 *   - `declined` — the sponsor declined; a fresh one follows
 *   - `unregistered` — aws no longer knows the client; a fresh registration and code follow
 *   - `unreachable` — no answer from aws (network, a service fault); the record stays
 * .note = an error this does not know is rethrown by the caller, never cast (rule.forbid.failhide)
 */
export type AwsSsoDeviceRedeemOutcome =
  | 'unapproved'
  | 'slowed'
  | 'expired'
  | 'declined'
  | 'unregistered'
  | 'unreachable';

const OUTCOME_BY_NAME = new Map<string, AwsSsoDeviceRedeemOutcome>([
  ['AuthorizationPendingException', 'unapproved'],
  ['SlowDownException', 'slowed'],
  ['ThrottlingException', 'slowed'],
  ['ExpiredTokenException', 'expired'],
  ['AccessDeniedException', 'declined'],
  ['InvalidClientException', 'unregistered'],
  ['UnauthorizedClientException', 'unregistered'],
  ['InternalServerException', 'unreachable'],
  ['TimeoutError', 'unreachable'],
]);

const UNREACHABLE_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ENOTFOUND',
  'EAI_AGAIN',
  'ETIMEDOUT',
  'EHOSTUNREACH',
  'ENETUNREACH',
]);

export const asAwsSsoDeviceRedeemOutcome = (input: {
  error: unknown;
}): AwsSsoDeviceRedeemOutcome | null => {
  // a structural read, since an error thrown across a vm realm (e.g. under jest) fails
  // `instanceof Error`
  if (typeof input.error !== 'object' || input.error === null) return null;
  const name = 'name' in input.error ? input.error.name : null;
  const byName =
    typeof name === 'string' ? OUTCOME_BY_NAME.get(name) : undefined;
  if (byName) return byName;
  const code = 'code' in input.error ? input.error.code : null;
  if (typeof code === 'string' && UNREACHABLE_CODES.has(code))
    return 'unreachable';
  if (isAwsSdkErrorWithNoServiceAnswer({ error: input.error }))
    return 'unreachable';
  return null;
};

/**
 * .what = is this an aws sdk error that no service answer produced, or a server fault
 * .why = the sdk throws a transport failure (a refused connection, a reset) as a bare `Error` with
 *        `$metadata` and no http status; a 5xx it cannot name carries `$fault: 'server'`. both mean
 *        aws did not answer the ask, so the login stays for the next re-run
 */
const isAwsSdkErrorWithNoServiceAnswer = (input: {
  error: object;
}): boolean => {
  if (!('$metadata' in input.error)) return false;
  const metadata = input.error.$metadata;
  if (typeof metadata !== 'object' || metadata === null) return false;
  const status =
    'httpStatusCode' in metadata ? metadata.httpStatusCode : undefined;
  if (status === undefined) return true;
  return '$fault' in input.error && input.error.$fault === 'server';
};
