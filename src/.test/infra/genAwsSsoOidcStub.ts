import { type IsoDuration, toMilliseconds } from 'iso-time';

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
  /** the answer real aws gives a device code it does not know, as the live suite proves */
  | 'forgotten'
  | 'faulted'
  /** a scope aws refuses for the client, which no re-run of the code can cure */
  | 'scoped'
  /** an ask aws refuses as malformed, a defect in the caller */
  | 'malformed'
  /** an answer of 200 that carries no token, which aws never sends */
  | 'empty'
  /** an error the outcome cast does not know, so the caller must rethrow it */
  | 'uncast'
  | {
      accessToken: string;
      expiresIn: IsoDuration;
      refreshToken: string | null;
    };

/**
 * .what = one answer the stub gives to a `RegisterClient` or a `StartDeviceAuthorization` ask
 * .why = a test scripts a refusal (a start url aws rejects), a throttle, a fault no cast knows, an
 *        answer with no body aws never sends, or a start with no prefilled link (`plain`), which
 *        the sso-oidc schema marks optional
 */
export type AwsSsoOidcStubAskAnswer =
  | 'ok'
  | 'plain'
  | 'refused'
  | 'throttled'
  | 'uncast'
  | 'empty';

/** the wire counts a span in whole seconds, as aws does */
const asWireSeconds = (input: { span: IsoDuration }): number =>
  Math.round(toMilliseconds(input.span) / 1000);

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
  forgotten: {
    status: 400,
    type: 'InvalidGrantException',
    error: 'invalid_grant',
  },
  faulted: {
    status: 500,
    type: 'InternalServerException',
    error: 'server_error',
  },
  scoped: {
    status: 400,
    type: 'InvalidScopeException',
    error: 'invalid_scope',
  },
  malformed: {
    status: 400,
    type: 'InvalidRequestException',
    error: 'invalid_request',
  },
  // a name no cast of keyrack knows, so a test sees it rethrown
  uncast: {
    status: 400,
    type: 'StubUnknownException',
    error: 'stub_unknown',
  },
} as const;

/** the ask each path serves, for the scripted answers of the register and the start */
const ASK_KIND_OF_PATH: Record<string, 'register' | 'start'> = {
  '/client/register': 'register',
  '/device_authorization': 'start',
};

/**
 * .what = the error of each scripted ask answer that is no success
 * .note = `refused` is the answer aws gives a start url or a region it rejects, as the live suite
 *         proves; `uncast` is a name no cast of keyrack knows, so a test sees it rethrown
 */
const ERROR_BY_ASK_ANSWER = {
  refused: {
    status: 400,
    type: 'InvalidRequestException',
    error: 'invalid_request',
  },
  throttled: {
    status: 400,
    type: 'ThrottlingException',
    error: 'throttled',
  },
  uncast: {
    status: 400,
    type: 'StubUnknownException',
    error: 'stub_unknown',
  },
} as const;

/** the answer aws gives a device code it never issued */
const ERROR_OF_GRANT_UNKNOWN = {
  status: 400,
  type: 'InvalidGrantException',
  error: 'invalid_grant',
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
  /** the life of each device code the stub issues; default 10m */
  expiresIn?: IsoDuration;
  /** the interval the stub asks a poller to keep; default 1s */
  interval?: IsoDuration;
  /** called each time the stub issues a token, so a test's fake of the portal may move on */
  onTokenIssued?: () => void;
}): Promise<{
  endpoint: string;
  sentinels: AwsSsoOidcStubSentinels;
  /** each ask the stub got, with the wall time it came in, so a test can judge the pace of asks */
  calls: { path: string; body: Record<string, unknown>; at: string }[];
  setTokenAnswers: (input: { answers: AwsSsoOidcStubTokenAnswer[] }) => void;
  /** how the register and the start asks answer from now on; each is `ok` until set */
  setAskAnswers: (answers: {
    register: AwsSsoOidcStubAskAnswer;
    start: AwsSsoOidcStubAskAnswer;
  }) => void;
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
  const calls: { path: string; body: Record<string, unknown>; at: string }[] =
    [];
  let tokenAnswers: AwsSsoOidcStubTokenAnswer[] = [];
  let askAnswers: {
    register: AwsSsoOidcStubAskAnswer;
    start: AwsSsoOidcStubAskAnswer;
  } = { register: 'ok', start: 'ok' };
  const issued = {
    clientSecrets: new Set<string>(),
    deviceCodes: new Set<string>(),
  };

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
      // the sdk sends json; a body that is not json is a wire change the test must see, never `{}`,
      // so the stub answers it as a server fault and the sdk call under test fails loud
      const body = ((): Record<string, unknown> | null => {
        if (!raw) return {};
        try {
          return JSON.parse(raw);
        } catch (error) {
          if (error instanceof SyntaxError) return null;
          throw error;
        }
      })();
      const path = req.url ?? '';
      if (body === null)
        return emit({
          status: 500,
          body: { message: `the oidc stub got a body that is not json at ${path}` },
          errorType: 'InternalServerException',
        });
      calls.push({ path, body, at: new Date().toISOString() });

      // the nth call of a path gets the nth sentinel, so a test can tell a prior secret from a
      // fresh one; the first is the base sentinel, and each later one contains it
      const asNthSentinel = (nthInput: { base: string }): string => {
        const nth = calls.filter((each) => each.path === path).length;
        return nth === 1 ? nthInput.base : `${nthInput.base}-${nth}`;
      };

      // a scripted refusal or an empty answer, for the ask this path serves
      const askKind = ASK_KIND_OF_PATH[path];
      const ask = askKind ? askAnswers[askKind] : 'ok';
      if (ask === 'empty') return emit({ status: 200, body: {} });
      if (ask !== 'ok' && ask !== 'plain')
        return emit({
          status: ERROR_BY_ASK_ANSWER[ask].status,
          body: {
            error: ERROR_BY_ASK_ANSWER[ask].error,
            error_description: `stub: a ${ask} ask at ${path}`,
          },
          errorType: ERROR_BY_ASK_ANSWER[ask].type,
        });

      if (path === '/client/register') {
        const clientSecret = asNthSentinel({ base: sentinels.clientSecret });
        issued.clientSecrets.add(clientSecret);
        return emit({
          status: 200,
          body: {
            clientId: sentinels.clientId,
            clientSecret,
            clientIdIssuedAt: Math.floor(Date.now() / 1000),
            clientSecretExpiresAt: Math.floor(Date.now() / 1000) + 90 * 86400,
          },
        });
      }

      if (path === '/device_authorization') {
        const deviceCode = asNthSentinel({ base: sentinels.deviceCode });
        issued.deviceCodes.add(deviceCode);
        return emit({
          status: 200,
          body: {
            deviceCode,
            userCode: sentinels.userCode,
            verificationUri: sentinels.verificationUri,
            ...(ask === 'plain'
              ? {}
              : {
                  verificationUriComplete: `${sentinels.verificationUri}?user_code=${sentinels.userCode}`,
                }),
            expiresIn: asWireSeconds({
              span: input?.expiresIn ?? { minutes: 10 },
            }),
            interval: asWireSeconds({ span: input?.interval ?? { seconds: 1 } }),
          },
        });
      }

      if (path === '/token') {
        // refuse what aws refuses: a client secret or a device code this stub never issued, so a
        // mis-wired ask goes red rather than get the scripted answer
        if (
          typeof body.clientSecret !== 'string' ||
          !issued.clientSecrets.has(body.clientSecret)
        )
          return emit({
            status: ERROR_BY_ANSWER.unregistered.status,
            body: {
              error: ERROR_BY_ANSWER.unregistered.error,
              error_description: 'stub: a client secret it never issued',
            },
            errorType: ERROR_BY_ANSWER.unregistered.type,
          });
        if (
          typeof body.deviceCode !== 'string' ||
          !issued.deviceCodes.has(body.deviceCode)
        )
          return emit({
            status: ERROR_OF_GRANT_UNKNOWN.status,
            body: {
              error: ERROR_OF_GRANT_UNKNOWN.error,
              error_description: 'stub: a device code it never issued',
            },
            errorType: ERROR_OF_GRANT_UNKNOWN.type,
          });

        // the last scripted answer repeats, as a real service answers a retry the same way
        const [answer, ...rest] = tokenAnswers;
        if (rest.length > 0) tokenAnswers = rest;
        const chosen = answer ?? 'unapproved';
        if (chosen === 'empty') return emit({ status: 200, body: {} });
        if (typeof chosen === 'object') {
          input?.onTokenIssued?.();
          return emit({
            status: 200,
            body: {
              accessToken: chosen.accessToken,
              tokenType: 'Bearer',
              expiresIn: asWireSeconds({ span: chosen.expiresIn }),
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
    }).catch((error: unknown): void => {
      // a fault of the stub itself answers 500, so the sdk call under test fails loud, never hangs;
      // a rethrow here would leave the request open. the answer carries the whole stack, so the
      // fault is read where it began
      if (res.headersSent) {
        res.destroy();
        return;
      }
      res.writeHead(500, {
        'content-type': 'application/json',
        'x-amzn-errortype': 'InternalServerException',
      });
      res.end(
        JSON.stringify({
          message: `the oidc stub faulted: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`,
        }),
      );
    });
  });
  await new Promise<void>((resolve) =>
    server.listen(0, '127.0.0.1', () => resolve()),
  );
  // a boundary cast: node types `address()` as `string | AddressInfo | null`, and a tcp server that
  // listens on a port always yields an AddressInfo
  const { port } = server.address() as AddressInfo;

  return {
    endpoint: `http://127.0.0.1:${port}`,
    sentinels,
    calls,
    setTokenAnswers: (setInput) => {
      tokenAnswers = setInput.answers;
    },
    setAskAnswers: (answers) => {
      askAnswers = answers;
    },
    close: () =>
      new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      ),
  };
};
