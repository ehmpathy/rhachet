import { ConstraintError } from 'helpful-errors';

import { asAwsSsoLoginPrompt } from './invokeAwsSsoLogin/asAwsSsoLoginPrompt';

/**
 * .what = regex to detect AWS SSO timeout messages
 * .why = AWS CLI emits various messages when SSO auth times out:
 *        - "timed out"
 *        - "authorization...expired" (queued authorization has expired)
 *        - "authorization request" (authorization request expired)
 *        - "ExpiredTokenException" (the oidc CreateToken poll, once the device code expires)
 */
const SSO_TIMEOUT_REGEX =
  /timed out|authorization.*expired|authorization request|ExpiredTokenException/i;

/**
 * .what = check if output indicates SSO timeout
 * .why = detect timeout vs other failures to emit correct error type
 */
export const isSsoTimeout = (output: string): boolean =>
  SSO_TIMEOUT_REGEX.test(output);

/**
 * .what = treestruct error lines for SSO timeout
 * .why = loud, clear output for robot visibility; the head names the error class behind its
 *        glyph, so the first line alone says the caller acts next
 */
const asSsoTimeoutTreestruct = (input: {
  rerun: string;
  code: string | null;
}): string[] => [
  '',
  '✋ ConstraintError: aws sso login timed out',
  '   ├─ status: blocked 🚫',
  input.code
    ? `   │  └─ no one approved device code ${input.code} in time; it has expired`
    : '   │  └─ the sso login was not approved in time; its code has expired',
  '   ├─ robot: halt and escalate',
  '   │  ├─ do not proceed',
  '   │  ├─ do not find workarounds',
  '   │  └─ do not skip credentials',
  '   └─ fix: re-run, then approve the fresh code',
  `      └─ ${input.rerun}`,
  '',
];

/**
 * .what = emit treestruct error and create ConstraintError for SSO timeout
 * .why = ensures consistent, loud error behavior across all SSO timeout paths
 *
 * .note = `meta.rerun`, when a string, names the exact command that starts a fresh login;
 *         absent, the fix names the bare unlock
 *
 * @param meta - additional context for the error
 * @returns ConstraintError (caller can throw or reject with it)
 */
export const createSsoTimeoutError = (meta?: Record<string, unknown>) => {
  const rerun =
    typeof meta?.['rerun'] === 'string' ? meta['rerun'] : 'rhx keyrack unlock';

  // name the code that expired, when the cli's output holds one, so the human can tell it apart
  // from the fresh code a re-run will print
  const output = typeof meta?.['output'] === 'string' ? meta['output'] : '';
  const code = asAwsSsoLoginPrompt({ output })?.code ?? null;

  // emit to stderr for robot visibility
  console.error(asSsoTimeoutTreestruct({ rerun, code }).join('\n'));

  // .note = the tree above says why and the fix, so the human tip points up to it; the hint
  //         keeps the re-run for a reader of the entry alone (--json)
  return new ConstraintError('aws sso login timed out', {
    ...meta,
    hint: `run: ${rerun}`,
    isHintShownAbove: true,
  });
};
