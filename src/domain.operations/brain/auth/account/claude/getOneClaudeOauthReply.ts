import {
  asClaudeReplyStatus,
  type ClaudeReplyStatus,
} from './asClaudeReplyStatus';
import { CLAUDE_OAUTH } from './claudeOauth';

/**
 * .what = one http call to a claude oauth endpoint, classified
 * .why = the mint, the profile and the usage reads share headers, a timeout, a no-redirect rule
 *   and a status table; one transport holds them
 * .note = a token rides only in the header or the body, never the url; no error here carries it
 * .note = a network fault (timeout, dns, reset) or a body that is not json is `unreadable`; only
 *   those fault kinds are caught, every other error propagates
 */
export const getOneClaudeOauthReply = async (input: {
  call: 'mint' | 'read';
  url: string;
  accessToken: string | null;
  body: Record<string, unknown> | null;
}): Promise<{
  status: ClaudeReplyStatus;
  httpStatus: number | null;
  json: unknown;
  fault: { kind: 'drift' | 'network'; detail: string } | null;
}> => {
  // compose the headers the endpoint expects
  const headers: Record<string, string> = {
    'anthropic-beta': CLAUDE_OAUTH.betaHeader,
    'User-Agent': CLAUDE_OAUTH.userAgent,
    ...(input.body ? { 'Content-Type': 'application/json' } : {}),
    ...(input.accessToken
      ? { Authorization: `Bearer ${input.accessToken}` }
      : {}),
  };

  // send the call; a network fault reads as unreadable, and names what the network said
  const sent = await fetch(input.url, {
    method: input.body ? 'POST' : 'GET',
    headers,
    body: input.body ? JSON.stringify(input.body) : undefined,
    redirect: 'manual',
    signal: AbortSignal.timeout(CLAUDE_OAUTH.timeoutMs),
  }).then(
    (response) => ({ response, fault: null }),
    (error: unknown) => {
      if (!isFetchFault(error)) throw error;
      return { response: null, fault: asFaultOfReply({ error }) };
    },
  );
  if (!sent.response)
    return {
      status: 'unreadable',
      httpStatus: null,
      json: null,
      fault: sent.fault,
    };
  const response = sent.response;

  // classify the status; read the body only on success
  const status = asClaudeReplyStatus({
    call: input.call,
    httpStatus: response.status,
  });
  if (status !== 'ok')
    return { status, httpStatus: response.status, json: null, fault: null };
  const body = await response.json().then(
    (json: unknown) => ({ json, fault: null }),
    (error: unknown) => {
      if (!isReplyBodyFault(error)) throw error;
      return { json: null, fault: asFaultOfReply({ error }) };
    },
  );
  if (body.fault !== null)
    return {
      status: 'unreadable',
      httpStatus: response.status,
      json: null,
      fault: body.fault,
    };
  return { status, httpStatus: response.status, json: body.json, fault: null };
};

/**
 * .what = a caught reply fault, named: a body that is not json is a `drift`, every other caught
 *   fault a `network` one; the detail is `<name>: <message>`, with its cause's message where it has one
 * .why = a timeout, a dns failure, a reset, and a drifted body each read apart to whoever reads the
 *   unreadable row, and each names its own cure
 * .note = the fault never carries the token: the token rides only in a header or a body
 */
const asFaultOfReply = (input: {
  error: unknown;
}): { kind: 'drift' | 'network'; detail: string } => {
  const kind = input.error instanceof SyntaxError ? 'drift' : 'network';
  if (!(input.error instanceof Error))
    return { kind, detail: String(input.error) };
  const cause: unknown = (input.error as { cause?: unknown }).cause; // the lib lacks Error.cause; read it as unknown
  const causeLabel = cause instanceof Error ? ` (${cause.message})` : '';
  return {
    kind,
    detail: `${input.error.name}: ${input.error.message}${causeLabel}`,
  };
};

/**
 * .what = is this error a fault of the reply body: not json, or a body cut off mid-read
 * .why = allowlist the body catch the same way as the fetch catch; any other error is ours, and propagates
 */
const isReplyBodyFault = (error: unknown): boolean =>
  error instanceof SyntaxError || isFetchFault(error);

/**
 * .what = is this error a fault fetch raises for the network, not a defect of ours
 * .why = allowlist the catch, so a real bug is never read as an unreadable reply
 */
const isFetchFault = (error: unknown): boolean =>
  error instanceof Error &&
  (error.name === 'TimeoutError' ||
    error.name === 'AbortError' ||
    (error.name === 'TypeError' && error.message === 'fetch failed'));
