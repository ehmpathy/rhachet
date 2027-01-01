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
 *   - `forgotten` — aws no longer knows the device code (`invalid_grant`, RFC 6749 §5.2), as real
 *                   aws answers a code it never issued or has dropped; a fresh code follows
 *   - `unreachable` — no answer from aws (network, a service fault); the record stays
 *   - `untrusted` — the tls handshake to aws failed on a cert this box does not trust, as behind
 *                   a proxy that inspects tls; only the box's ca config can cure it; the record stays
 *   - `scope-refused` — aws refused the scopes the client was registered with
 *                       (`invalid_scope`, RFC 6749 §5.2); only the profile can fix it
 *   - `request-refused` — aws refused the ask as malformed (`invalid_request`); a keyrack defect
 * .note = a refused scope or request would fail the same on every re-run of the code, so the code
 *         ends there, and the caller says who must act
 * .note = an error this does not know is rethrown by the caller, never cast (rule.forbid.failhide)
 */
export type AwsSsoDeviceRedeemOutcome =
  | 'unapproved'
  | 'slowed'
  | 'expired'
  | 'declined'
  | 'unregistered'
  | 'forgotten'
  | 'unreachable'
  | 'untrusted'
  | 'scope-refused'
  | 'request-refused';

const OUTCOME_BY_NAME = new Map<string, AwsSsoDeviceRedeemOutcome>([
  ['AuthorizationPendingException', 'unapproved'],
  ['SlowDownException', 'slowed'],
  ['ThrottlingException', 'slowed'],
  ['ExpiredTokenException', 'expired'],
  ['AccessDeniedException', 'declined'],
  ['InvalidClientException', 'unregistered'],
  ['UnauthorizedClientException', 'unregistered'],
  ['InvalidGrantException', 'forgotten'],
  ['InvalidScopeException', 'scope-refused'],
  ['InvalidRequestException', 'request-refused'],
  ['InternalServerException', 'unreachable'],
  ['TimeoutError', 'unreachable'],
]);

/** the node tls codes of a cert the box does not trust (node `tls`, openssl verify errors) */
const UNTRUSTED_CODES = new Set([
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'UNABLE_TO_GET_ISSUER_CERT',
  'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
  'SELF_SIGNED_CERT_IN_CHAIN',
  'DEPTH_ZERO_SELF_SIGNED_CERT',
  'CERT_UNTRUSTED',
  'CERT_SIGNATURE_FAILURE',
  'CERT_HAS_EXPIRED',
  'CERT_NOT_YET_VALID',
  'ERR_TLS_CERT_ALTNAME_INVALID',
]);

/**
 * the openssl text of each code above; the sdk wraps an error that fails `instanceof Error` (one
 * thrown across a vm realm) as `AWS SDK error wrapper for <text>`, which keeps the text and drops
 * the code, so the text is read where no code is left
 */
const UNTRUSTED_PHRASES = [
  'unable to verify the first certificate',
  'unable to get issuer certificate',
  'unable to get local issuer certificate',
  'self-signed certificate',
  'self signed certificate',
  'certificate not trusted',
  'certificate signature failure',
  'certificate has expired',
  'certificate is not yet valid',
  "does not match certificate's altnames",
];
const SDK_WRAPPER_PREFIX = 'AWS SDK error wrapper for ';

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
  if (typeof code === 'string' && UNTRUSTED_CODES.has(code)) return 'untrusted';
  if (isSdkWrapperOfUntrustedCert({ error: input.error })) return 'untrusted';
  if (typeof code === 'string' && UNREACHABLE_CODES.has(code))
    return 'unreachable';
  if (isAwsSdkErrorWithNoServiceAnswer({ error: input.error }))
    return 'unreachable';
  return null;
};

/**
 * .what = is this the sdk's wrapper of a tls error on a cert the box does not trust
 * .why = the wrapper keeps only the text of the error it wraps; read only inside the wrapper, so a
 *        service answer whose message names a cert is never cast by its words
 */
const isSdkWrapperOfUntrustedCert = (input: { error: object }): boolean => {
  const message = 'message' in input.error ? input.error.message : null;
  if (typeof message !== 'string') return false;
  if (!message.startsWith(SDK_WRAPPER_PREFIX)) return false;
  return UNTRUSTED_PHRASES.some((phrase) => message.includes(phrase));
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
