import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { text } from 'node:stream/consumers';

/**
 * .what = one answer the stub gives to a `CreateToken` ask
 * .why = a test scripts the approval: not yet, slow down, approved, declined, expired, or a fault
 */
export type AwsSsoOidcStubTokenAnswer =
  | 'unapproved'
  | 'slowed'
  | 'expired'
  | 'declined'
  | 'unregistered'
  | 'faulted'
  | {
      accessToken: string;
      expiresInSeconds: number;
      refreshToken: string | null;
    };

/**
 * .what = the sentinel values the stub hands out, so a test can grep every output for them
 */
export interface AwsSsoOidcStubSentinels {
  clientId: string;
  clientSecret: string;
  deviceCode: string;
  userCode: string;
  verificationUri: string;
}

const ERROR_BY_ANSWER = {
  unapproved: {
    status: 400,
    type: 'AuthorizationPendingException',
    error: 'authorization_pending',
  },
  slowed: { status: 400, type: 'SlowDownException', error: 'slow_down' },
  expired: {
    status: 400,
    type: 'ExpiredTokenException',
    error: 'expired_token',
  },
  declined: {
    status: 400,
    type: 'AccessDeniedException',
    error: 'access_denied',
  },
  unregistered: {
    status: 401,
    type: 'InvalidClientException',
    error: 'invalid_client',
  },
  faulted: {
    status: 500,
    type: 'InternalServerException',
    error: 'server_error',
  },
} as const;

/**
 * .what = a local stand-in for aws sso-oidc, that speaks its real restJson1 wire
 * .why = the real `@aws-sdk/client-sso-oidc` client really serializes and really posts, pointed here
 *        by `AWS_ENDPOINT_URL_SSO_OIDC`; only the remote service is local, so no portal, no human,
 *        and no credential is needed to prove a device-code login
 *
 * .note = deliberate mutation: the stub records each call and consumes its scripted answers, since
 *         a test reads what was asked, in order
 * .note = the last scripted answer repeats until the test sets new ones; unscripted, it answers
 *         not yet approved
 * .note = each registration and each start after the first gets a suffixed secret
 *         (`<sentinel>-2`, …), so a grep for the base sentinel still catches every one
 */
export const genAwsSsoOidcStub = async (input?: {
  sentinels?: Partial<AwsSsoOidcStubSentinels>;
  expiresInSeconds?: number;
  intervalSeconds?: number;
  /** called each time the stub issues a token, so a test's fake of the portal may move on */
  onTokenIssued?: () => void;
}): Promise<{
  endpoint: string;
  sentinels: AwsSsoOidcStubSentinels;
  calls: { path: string; body: Record<string, unknown> }[];
  setTokenAnswers: (answers: AwsSsoOidcStubTokenAnswer[]) => void;
  close: () => Promise<void>;
}> => {
  const sentinels: AwsSsoOidcStubSentinels = {
    clientId: 'stub-client-id-sentinel',
    clientSecret: 'stub-client-secret-sentinel',
    deviceCode: 'stub-device-code-sentinel',
    userCode: 'STUB-CODE',
    verificationUri: 'https://device.sso.stub.example.com/',
    ...input?.sentinels,
  };
  const calls: { path: string; body: Record<string, unknown> }[] = [];
  let tokenAnswers: AwsSsoOidcStubTokenAnswer[] = [];

  const server: Server = createServer((req, res) => {
    void text(req).then((raw) => {
      const emit = (emitInput: {
        status: number;
        body: unknown;
        errorType?: string;
      }): void => {
        res.writeHead(emitInput.status, {
          'content-type': 'application/json',
          ...(emitInput.errorType
            ? { 'x-amzn-errortype': emitInput.errorType }
            : {}),
        });
        res.end(JSON.stringify(emitInput.body));
      };
      const body = ((): Record<string, unknown> => {
        try {
          return raw ? JSON.parse(raw) : {};
        } catch {
          return {};
        }
      })();
      const path = req.url ?? '';
      calls.push({ path, body });

      // the nth call of a path gets the nth sentinel, so a test can tell a prior secret from a
      // fresh one; the first is the base sentinel, and each later one contains it
      const asNthSentinel = (nthInput: { base: string }): string => {
        const nth = calls.filter((each) => each.path === path).length;
        return nth === 1 ? nthInput.base : `${nthInput.base}-${nth}`;
      };

      if (path === '/client/register')
        return emit({
          status: 200,
          body: {
            clientId: sentinels.clientId,
            clientSecret: asNthSentinel({ base: sentinels.clientSecret }),
            clientIdIssuedAt: Math.floor(Date.now() / 1000),
            clientSecretExpiresAt: Math.floor(Date.now() / 1000) + 90 * 86400,
          },
        });

      if (path === '/device_authorization')
        return emit({
          status: 200,
          body: {
            deviceCode: asNthSentinel({ base: sentinels.deviceCode }),
            userCode: sentinels.userCode,
            verificationUri: sentinels.verificationUri,
            verificationUriComplete: `${sentinels.verificationUri}?user_code=${sentinels.userCode}`,
            expiresIn: input?.expiresInSeconds ?? 600,
            interval: input?.intervalSeconds ?? 1,
          },
        });

      if (path === '/token') {
        // the last scripted answer repeats, as a real service answers a retry the same way
        const [answer, ...rest] = tokenAnswers;
        if (rest.length > 0) tokenAnswers = rest;
        const chosen = answer ?? 'unapproved';
        if (typeof chosen === 'object') {
          input?.onTokenIssued?.();
          return emit({
            status: 200,
            body: {
              accessToken: chosen.accessToken,
              tokenType: 'Bearer',
              expiresIn: chosen.expiresInSeconds,
              ...(chosen.refreshToken
                ? { refreshToken: chosen.refreshToken }
                : {}),
            },
          });
        }
        const fault = ERROR_BY_ANSWER[chosen];
        return emit({
          status: fault.status,
          body: { error: fault.error, error_description: `stub ${chosen}` },
          errorType: fault.type,
        });
      }

      return emit({
        status: 404,
        body: { message: `the stub knows no path ${path}` },
        errorType: 'ResourceNotFoundException',
      });
    });
  });
  await new Promise<void>((resolve) =>
    server.listen(0, '127.0.0.1', () => resolve()),
  );
  const { port } = server.address() as AddressInfo;

  return {
    endpoint: `http://127.0.0.1:${port}`,
    sentinels,
    calls,
    setTokenAnswers: (answers) => {
      tokenAnswers = answers;
    },
    close: () =>
      new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      ),
  };
};
