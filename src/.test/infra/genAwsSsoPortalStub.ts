import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

/**
 * .what = the role credentials the stub hands out, so a test can tell a real answer from a guess
 */
export interface AwsSsoPortalStubSentinels {
  accessKeyId: string;
  secretAccessKey: string;
  sessionToken: string;
}

/**
 * .what = a local stand-in for the aws sso portal, that speaks its real `GetRoleCredentials` wire
 * .why = a real reader of the sso token file (the aws cli, the node sdk) sends the token it read as
 *        its bearer; the stub answers only the bearer it was told to expect, so a reader that read no
 *        file, or the wrong one, is refused, and the proof rests on the file keyrack wrote
 *
 * .note = deliberate mutation: the stub records each call, since a test reads what was asked
 */
export const genAwsSsoPortalStub = async (input: {
  bearerExpected: string;
}): Promise<{
  endpoint: string;
  sentinels: AwsSsoPortalStubSentinels;
  calls: { path: string; bearer: string | null }[];
  close: () => Promise<void>;
}> => {
  const sentinels: AwsSsoPortalStubSentinels = {
    accessKeyId: 'ASIASTUBPORTALSENTINEL',
    secretAccessKey: 'stub-portal-secret-access-key-sentinel',
    sessionToken: 'stub-portal-session-token-sentinel',
  };
  const calls: { path: string; bearer: string | null }[] = [];

  const server: Server = createServer((req, res) => {
    const path = req.url ?? '';
    const bearerHeader = req.headers['x-amz-sso_bearer_token'];
    const bearer = typeof bearerHeader === 'string' ? bearerHeader : null;
    calls.push({ path, bearer });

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

    if (!path.startsWith('/federation/credentials'))
      return emit({
        status: 404,
        body: { message: `the stub knows no path ${path}` },
        errorType: 'ResourceNotFoundException',
      });

    if (bearer !== input.bearerExpected)
      return emit({
        status: 401,
        body: { message: 'Session token not found or invalid' },
        errorType: 'UnauthorizedException',
      });

    return emit({
      status: 200,
      body: {
        roleCredentials: {
          ...sentinels,
          expiration: Date.now() + 60 * 60 * 1000,
        },
      },
    });
  });
  await new Promise<void>((accept) =>
    server.listen(0, '127.0.0.1', () => accept()),
  );
  // a boundary cast: node types `address()` as `string | AddressInfo | null`, and a tcp server that
  // listens on a port always yields an AddressInfo
  const { port } = server.address() as AddressInfo;

  return {
    endpoint: `http://127.0.0.1:${port}`,
    sentinels,
    calls,
    close: () =>
      new Promise<void>((accept, reject) =>
        server.close((error) => (error ? reject(error) : accept())),
      ),
  };
};
