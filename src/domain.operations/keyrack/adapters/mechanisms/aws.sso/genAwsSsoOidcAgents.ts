import { ConstraintError, MalfunctionError } from 'helpful-errors';

import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';

import { readFileSync } from 'node:fs';
import { Agent as HttpAgent } from 'node:http';
import { Agent as HttpsAgent } from 'node:https';
import { isNodeProxyEnvAble } from './isNodeProxyEnvAble';

/**
 * .what = the http and https agents the sso-oidc client asks through
 * .why = the aws cli this flow replaced honors `HTTPS_PROXY`, `HTTP_PROXY`, `NO_PROXY` and
 *        `AWS_CA_BUNDLE`; the node sdk honors none of them, so a box behind a proxy or a private ca
 *        would see "aws could not be reached" where `aws sso login` worked
 *
 * .note = the proxy is node's own (`proxyEnv`, node >= 22.21): it reads the same env vars the aws
 *         cli does, `NO_PROXY` included, and needs no dependency
 * .note = a ca bundle keyrack cannot read is the caller's to fix, never a silent fall back to the
 *         default trusted roots, which would fail later as an unreachable aws
 * .note = a node too old for `proxyEnv` is refused only where the box names a proxy: an older node
 *         drops the option without a word, and the proxy the box names would be skipped
 */
export const genAwsSsoOidcAgents = (input: {
  env: NodeJS.ProcessEnv;
  node: { version: string };
}): { httpAgent: HttpAgent; httpsAgent: HttpsAgent } => {
  // a proxy the box names must be one the agent honors
  const proxyNamed = getOneProxyNamed({ env: input.env });
  if (proxyNamed && !isNodeProxyEnvAble({ version: input.node.version }))
    throw new ConstraintError(
      'this node cannot send the sso login through the proxy the box names',
      {
        proxyVar: proxyNamed,
        nodeVersion: input.node.version,
        hint: `upgrade node to 22.21 or later, which honors ${proxyNamed}; then re-run`,
      },
    );

  const ca = getOneCaBundle({ path: input.env.AWS_CA_BUNDLE ?? null });

  // a boundary cast: `proxyEnv` is a node 22.21 agent option the installed @types/node predates;
  // drop it once the types carry it
  const proxy = { proxyEnv: input.env } as object;
  return {
    httpAgent: new HttpAgent({ keepAlive: false, ...proxy }),
    httpsAgent: new HttpsAgent({
      keepAlive: false,
      ...proxy,
      ...(ca ? { ca } : {}),
    }),
  };
};

/**
 * .what = the name of the proxy env var the box sets, or none
 * .why = the same vars `proxyEnv` reads, in either case, as the aws cli reads them
 */
const getOneProxyNamed = (input: { env: NodeJS.ProcessEnv }): string | null =>
  ['HTTPS_PROXY', 'https_proxy', 'HTTP_PROXY', 'http_proxy'].find(
    (name) => !!input.env[name],
  ) ?? null;

/**
 * the read faults a caller cures by the path it names: absent, unreadable, or not a file
 */
const CA_BUNDLE_PATH_FAULTS = [
  'ENOENT',
  'EACCES',
  'EPERM',
  'EISDIR',
  'ELOOP',
  'ENOTDIR',
];

/**
 * .what = read the ca bundle `AWS_CA_BUNDLE` names, or none if it names none
 * .note = only a fault of the path is the caller's; any other read fault is the box's, and keeps
 *         its cause
 */
const getOneCaBundle = (input: { path: string | null }): Buffer | null => {
  if (!input.path) return null;
  try {
    return readFileSync(input.path);
  } catch (error) {
    const code = asErrnoCode({ error });
    const cause = error instanceof Error ? error : undefined;
    if (code && CA_BUNDLE_PATH_FAULTS.includes(code))
      throw new ConstraintError(
        'AWS_CA_BUNDLE names a file keyrack cannot read',
        {
          path: input.path,
          code,
          hint: 'point AWS_CA_BUNDLE at a readable pem file, or unset it',
          cause,
        },
      );
    throw new MalfunctionError(
      'the ca bundle AWS_CA_BUNDLE names failed to read',
      {
        path: input.path,
        code,
        hint: 're-run; if it recurs, check the disk and report it with this error',
        cause,
      },
    );
  }
};
