import type { IsoTimeStamp } from 'iso-time';
import { now } from 'iso-time';

import { asClaudeAuthorizeUrl } from './asClaudeAuthorizeUrl';
import type { ClaudeReplyStatus } from './asClaudeReplyStatus';
import { asClaudeTokenFromMintReply } from './asClaudeTokenFromMintReply';
import { CLAUDE_OAUTH } from './claudeOauth';
import { genClaudeOauthRedirectListener } from './genClaudeOauthRedirectListener';
import { genClaudePkcePair } from './genClaudePkcePair';
import { getOneClaudeOauthReply } from './getOneClaudeOauthReply';

/**
 * .what = the outcome of one mint
 * .note
 *   - ok        = the token, its lapse date, and the scopes the provider granted
 *   - refused   = the human declined at the browser, or the state did not match
 *   - closed    = no approval arrived within the window
 *   - the rest  = the exchange call's own status (rate-limited, unreadable, dead)
 */
export type ClaudeTokenMinted =
  | { status: 'ok'; token: string; lapsesAt: IsoTimeStamp; scopes: string[] }
  | { status: 'refused'; reason: string }
  | { status: 'closed' }
  | { status: Exclude<ClaudeReplyStatus, 'ok'>; httpStatus: number | null };

/**
 * .what = mint a year-long claude token by rhachet's own pkce flow: one browser approval, no `/login`
 * .why = case=1 — `set` needs a token that lives a year and carries `user:profile`; a stock
 *   `claude setup-token` grants `user:inference` alone (spike, S12, F31)
 * .note = a local listener on 127.0.0.1 takes the redirect; the code is exchanged with the pkce
 *   verifier and `expires_in` one year. the token rides only in the exchange body and reply, never a
 *   url, argv, or log
 * .note = `announce` hands the authorize url to the caller (for stderr), so a box whose browser does
 *   not open still reaches it; `openBrowser` is a seam, so a test never opens one
 */
export const getOneClaudeTokenMinted = async (
  input: { timeoutMs: number },
  context: {
    openBrowser: (input: { url: string }) => void;
    announce: (input: { url: string }) => void;
  },
): Promise<ClaudeTokenMinted> => {
  // the pkce pair and the state that bind the approval to this call
  const { verifier, challenge, state } = genClaudePkcePair();

  // listen for the redirect, and send the human to the approval page
  const listener = await genClaudeOauthRedirectListener();
  const { redirectUri } = listener;
  const url = asClaudeAuthorizeUrl({ redirectUri, challenge, state });
  context.announce({ url });
  context.openBrowser({ url });

  // await the approval, then stop the listener whatever came back
  const approval = await listener
    .getOneApproval({ state, timeoutMs: input.timeoutMs })
    .finally(() => listener.close());
  if (approval.status !== 'approved') return approval;

  // exchange the code for the year-long token
  const reply = await getOneClaudeOauthReply({
    call: 'mint',
    url: CLAUDE_OAUTH.url.token,
    accessToken: null,
    body: {
      grant_type: 'authorization_code',
      code: approval.code,
      redirect_uri: redirectUri,
      client_id: CLAUDE_OAUTH.clientId,
      code_verifier: verifier,
      state,
      expires_in: CLAUDE_OAUTH.tokenLifetimeSeconds,
    },
  });
  if (reply.status !== 'ok')
    return { status: reply.status, httpStatus: reply.httpStatus };

  // cast the reply; a drifted one reads as unreadable
  const minted = asClaudeTokenFromMintReply({ json: reply.json, now: now() });
  if (!minted) return { status: 'unreadable', httpStatus: reply.httpStatus };
  return { status: 'ok', ...minted };
};
