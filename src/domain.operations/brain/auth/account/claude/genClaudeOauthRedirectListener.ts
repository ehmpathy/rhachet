import { createServer, type Server } from 'node:http';
import { CLAUDE_OAUTH } from './claudeOauth';

/**
 * .what = the outcome of the one redirect a listener awaits
 */
export type ClaudeOauthApproval =
  | { status: 'approved'; code: string }
  | { status: 'refused'; reason: string }
  | { status: 'closed' };

/**
 * .what = a listener on a free 127.0.0.1 port that takes the provider's redirect after approval
 * .why = the browser half of the mint, apart from the exchange (r4): the raw http i/o lives here,
 *   so the mint orchestrator reads as pkce → approve → exchange → cast
 * .note = the caller must `close` it, whatever the approval returned
 */
export const genClaudeOauthRedirectListener = async (): Promise<{
  redirectUri: string;
  getOneApproval: (input: {
    state: string;
    timeoutMs: number;
  }) => Promise<ClaudeOauthApproval>;
  close: () => void;
}> => {
  // listen on a free local port
  const server = createServer();
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  const redirectUri = `http://localhost:${port}/callback`;

  return {
    redirectUri,
    getOneApproval: (input) =>
      getOneApproval({ server, redirectUri, ...input }),
    close: () => server.close(),
  };
};

/**
 * .what = the one redirect the listener awaits: its code, a refusal, or a close on timeout
 * .note = any path other than `/callback` is answered 404 and ignored, so a favicon probe never
 *   ends the wait
 */
const getOneApproval = (input: {
  server: Server;
  redirectUri: string;
  state: string;
  timeoutMs: number;
}): Promise<ClaudeOauthApproval> =>
  new Promise((done) => {
    const timer = setTimeout(() => done({ status: 'closed' }), input.timeoutMs);
    input.server.on('request', (req, res) => {
      // ignore every path but the callback
      const got = new URL(req.url ?? '/', input.redirectUri);
      if (got.pathname !== '/callback') {
        res.writeHead(404).end();
        return;
      }

      // send the browser to the provider's own approved page
      res.writeHead(302, { Location: CLAUDE_OAUTH.url.approved }).end();
      clearTimeout(timer);

      // a refusal, a forged state, or an absent code ends the mint with naught minted
      const error = got.searchParams.get('error');
      if (error) return done({ status: 'refused', reason: error });
      if (got.searchParams.get('state') !== input.state)
        return done({ status: 'refused', reason: 'state mismatch' });
      const code = got.searchParams.get('code');
      if (!code) return done({ status: 'refused', reason: 'no code returned' });
      done({ status: 'approved', code });
    });
  });
