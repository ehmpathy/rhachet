import { ConstraintError } from 'helpful-errors';
import { asIsoTimeStamp } from 'iso-time';

import { getLocalTimeZone } from '@src/infra/getLocalTimeZone';

import { asAwsSsoDeviceLastGoodWords } from './invokeAwsSsoLogin/asAwsSsoDeviceLastGoodWords';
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
 * .what = the status and fix lines of a timeout, by whether its code still lives
 * .why = a device code outlives the wait of a live reader: its record stays, so a re-run redeems
 *        an approval of that same code; only a dead code asks for a fresh one
 */
const asSsoTimeoutCauseLines = (input: {
  code: string | null;
  live: { userCode: string; lastGoodWords: string } | null;
}): { cause: string[]; fix: string } => {
  if (input.live)
    return {
      cause: [
        `   │  ├─ no one approved device code ${input.live.userCode} in time`,
        `   │  └─ the code stays good until ${input.live.lastGoodWords}`,
      ],
      fix: `   └─ fix: approve code ${input.live.userCode} before that minute, then re-run`,
    };
  return {
    cause: [
      input.code
        ? `   │  └─ no one approved device code ${input.code} in time; it has expired`
        : '   │  └─ the sso login was not approved in time; its code has expired',
    ],
    fix: '   └─ fix: re-run, then approve the fresh code',
  };
};

/**
 * .what = treestruct error lines for SSO timeout
 * .why = loud, clear output for robot visibility; the head names the error class behind its
 *        glyph, so the first line alone says the caller acts next
 */
const asSsoTimeoutTreestruct = (input: {
  rerun: string;
  code: string | null;
  live: { userCode: string; lastGoodWords: string } | null;
}): string[] => {
  const lines = asSsoTimeoutCauseLines(input);
  return [
    '',
    '✋ ConstraintError: aws sso login timed out',
    '   ├─ status: blocked 🚫',
    ...lines.cause,
    '   ├─ robot: halt and escalate',
    '   │  ├─ do not proceed',
    '   │  ├─ do not find workarounds',
    '   │  └─ do not skip credentials',
    lines.fix,
    `      └─ ${input.rerun}`,
    '',
  ];
};

/**
 * .what = emit treestruct error and create ConstraintError for SSO timeout
 * .why = ensures consistent, loud error behavior across all SSO timeout paths
 *
 * .note = `meta.rerun`, when a string, names the exact command that starts a fresh login;
 *         absent, the fix names the bare unlock
 * .note = `meta.userCode` and `meta.lastGoodAt`, when both are set, name a device code that still
 *         lives; the fix then asks for an approval of it, never for a fresh code
 *
 * @param meta - additional context for the error
 * @returns ConstraintError (caller can throw or reject with it)
 */
export const createSsoTimeoutError = (meta?: Record<string, unknown>) => {
  const rerun =
    typeof meta?.['rerun'] === 'string' ? meta['rerun'] : 'rhx keyrack unlock';

  // name the code that expired, when the cli's output has one, so the human can tell it apart
  // from the fresh code a re-run will print
  const output = typeof meta?.['output'] === 'string' ? meta['output'] : '';
  const code = asAwsSsoLoginPrompt({ output })?.code ?? null;

  // a device code that still lives names itself and its last good minute
  const userCode =
    typeof meta?.['userCode'] === 'string' ? meta['userCode'] : null;
  const lastGoodAt =
    typeof meta?.['lastGoodAt'] === 'string'
      ? asIsoTimeStamp(meta['lastGoodAt'])
      : null;
  const live =
    userCode && lastGoodAt
      ? {
          userCode,
          lastGoodWords: asAwsSsoDeviceLastGoodWords({
            at: lastGoodAt,
            timeZone: getLocalTimeZone(),
          }),
        }
      : null;

  // emit to stderr for robot visibility
  console.error(asSsoTimeoutTreestruct({ rerun, code, live }).join('\n'));

  // .note = the tree above says why and the fix, so the human tip points up to it; the hint
  //         keeps the re-run for a reader of the entry alone (--json)
  return new ConstraintError('aws sso login timed out', {
    ...meta,
    hint: live
      ? `approve code ${live.userCode} before ${live.lastGoodWords}, then run: ${rerun}`
      : `run: ${rerun}`,
    isHintShownAbove: true,
  });
};
