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

const OUTCOME_BY_NAME: Record<string, AwsSsoDeviceRedeemOutcome> = {
  AuthorizationPendingException: 'unapproved',
  SlowDownException: 'slowed',
  ThrottlingException: 'slowed',
  ExpiredTokenException: 'expired',
  AccessDeniedException: 'declined',
  InvalidClientException: 'unregistered',
  UnauthorizedClientException: 'unregistered',
  InternalServerException: 'unreachable',
  TimeoutError: 'unreachable',
};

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
  if (!(input.error instanceof Error)) return null;
  const byName = OUTCOME_BY_NAME[input.error.name];
  if (byName) return byName;
  const code = (input.error as Error & { code?: unknown }).code;
  if (typeof code === 'string' && UNREACHABLE_CODES.has(code))
    return 'unreachable';
  return null;
};
