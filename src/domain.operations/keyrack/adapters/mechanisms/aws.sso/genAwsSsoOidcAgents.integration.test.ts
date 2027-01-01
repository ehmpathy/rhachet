import { ConstraintError } from 'helpful-errors';
import { getError, given, then, useBeforeAll, when } from 'test-fns';

import { createServer, request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { genAwsSsoOidcAgents } from './genAwsSsoOidcAgents';

/** the node this suite runs on; its proxy cases need one >= 22.21, as ci runs */
const NODE_NOW = { version: process.versions.node };

/** a server on a free local port, closed after the suite */
const genServerOnPort = async (input: {
  server: Server;
}): Promise<{ url: string; close: () => Promise<void> }> => {
  await new Promise<void>((done) =>
    input.server.listen(0, '127.0.0.1', () => done()),
  );
  // a boundary cast: a tcp server that listens on a port always yields an AddressInfo
  const { port } = input.server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((done) => input.server.close(() => done())),
  };
};

/** one GET through the agent, to the url given; settles with the body */
const getBodyVia = (input: {
  url: string;
  agent: ReturnType<typeof genAwsSsoOidcAgents>['httpAgent'];
}): Promise<string> =>
  new Promise((done, fail) => {
    const req = request(input.url, { agent: input.agent }, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer) => chunks.push(chunk));
      res.on('end', () => done(Buffer.concat(chunks).toString()));
    });
    req.on('error', fail);
    req.end();
  });

describe('genAwsSsoOidcAgents', () => {
  // .note = deliberate mutation: the proxy records each ask it saw, since a test reads them
  const scene = useBeforeAll(async () => {
    const target = await genServerOnPort({
      server: createServer((_req, res) => res.end('from-target')),
    });
    const proxied: string[] = [];
    // a forward proxy for plain http: the ask names the absolute url, and the proxy forwards it
    const proxy = await genServerOnPort({
      server: createServer((req, res) => {
        proxied.push(req.url ?? '');
        const forward = request(req.url ?? '', (answer) => answer.pipe(res));
        forward.on('error', () => res.destroy());
        forward.end();
      }),
    });
    return { target, proxy, proxied };
  });
  afterAll(async () => {
    await scene.target.close();
    await scene.proxy.close();
  });

  given('[case1] a box that names a proxy', () => {
    when('[t0] an ask goes through the agent', () => {
      then('the proxy carries the ask to aws', async () => {
        const before = scene.proxied.length;
        const { httpAgent } = genAwsSsoOidcAgents({
          env: { HTTP_PROXY: scene.proxy.url },
          node: NODE_NOW,
        });
        const body = await getBodyVia({
          url: `${scene.target.url}/client/register`,
          agent: httpAgent,
        });
        expect(body).toEqual('from-target');
        expect(scene.proxied.slice(before)).toEqual([
          `${scene.target.url}/client/register`,
        ]);
      });
    });

    when('[t1] the host is in NO_PROXY', () => {
      then('the ask goes direct, as the aws cli would send it', async () => {
        const before = scene.proxied.length;
        const { httpAgent } = genAwsSsoOidcAgents({
          env: { HTTP_PROXY: scene.proxy.url, NO_PROXY: '127.0.0.1' },
          node: NODE_NOW,
        });
        const body = await getBodyVia({
          url: `${scene.target.url}/client/register`,
          agent: httpAgent,
        });
        expect(body).toEqual('from-target');
        expect(scene.proxied.slice(before)).toEqual([]);
      });
    });
  });

  given('[case2] a box that names no proxy', () => {
    when('[t0] an ask goes through the agent', () => {
      then('the ask goes direct', async () => {
        const before = scene.proxied.length;
        const { httpAgent } = genAwsSsoOidcAgents({ env: {}, node: NODE_NOW });
        const body = await getBodyVia({
          url: `${scene.target.url}/client/register`,
          agent: httpAgent,
        });
        expect(body).toEqual('from-target');
        expect(scene.proxied.slice(before)).toEqual([]);
      });
    });
  });

  given('[case3] AWS_CA_BUNDLE names a file that is absent', () => {
    when('[t0] the agents are built', () => {
      then('it refuses as a constraint that names the path', async () => {
        const error = await getError(async () =>
          genAwsSsoOidcAgents({
            env: { AWS_CA_BUNDLE: '/nonexistent/keyrack-ca-bundle.pem' },
            node: NODE_NOW,
          }),
        );
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain(
          'AWS_CA_BUNDLE names a file keyrack cannot read',
        );
        expect(error.message).toContain('/nonexistent/keyrack-ca-bundle.pem');
      });
    });
  });

  given('[case4] a node older than 22.21, which drops proxyEnv', () => {
    const NODE_OLD = { version: '22.20.0' };

    when('[t0] the box names a proxy', () => {
      then(
        'it refuses as a constraint that names the node to upgrade to',
        async () => {
          const error = await getError(async () =>
            genAwsSsoOidcAgents({
              env: { HTTPS_PROXY: 'http://proxy.example.com:3128' },
              node: NODE_OLD,
            }),
          );
          expect(error).toBeInstanceOf(ConstraintError);
          expect(error.message).toContain(
            'this node cannot send the sso login through the proxy the box names',
          );
          expect(error.message).toContain('upgrade node to 22.21 or later');
          expect(error.message).toMatchSnapshot();
        },
      );
    });

    when('[t1] the box names no proxy', () => {
      then('the agents are built, since no proxy is dropped', () => {
        const agents = genAwsSsoOidcAgents({ env: {}, node: NODE_OLD });
        expect(agents.httpsAgent).toBeDefined();
      });
    });
  });
});
