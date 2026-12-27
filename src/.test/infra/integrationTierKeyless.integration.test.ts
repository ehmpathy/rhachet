import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { TEST_REPO_ROOT } from './genTempDirPhysical';

/**
 * .what = jest's own bin, never `npx`
 * .why = the child must BE the jest main process, so its exit code is jest's verdict
 */
const JEST_BIN = join(TEST_REPO_ROOT, 'node_modules/.bin/jest');

const PROBE_KEYLESS = '<rootDir>/src/.test/assets/keyless-clamp/probe.keyless.ts';

/**
 * .what = the env of a nested run on a host that has no test key
 * .why = every key the test manifest declares must read absent, on any host: on ci the keys
 *        arrive as env vars, so they are stripped; on a dev box they arrive from the keyrack
 *        daemon, so the daemon is made unreachable via an empty XDG_RUNTIME_DIR
 * .note = HOME is kept: keyrack still reads its host manifest, so `get` answers `absent` per
 *         key, never a fault of its own
 */
const genKeylessEnv = (input: { runtimeDir: string }): NodeJS.ProcessEnv => {
  const {
    JEST_WORKER_ID: _worker,
    TEST_FNS_KEEP: _keep,
    TEST_FNS_RUN: _run,
    ...envOuter
  } = process.env;
  const envKeyless = Object.fromEntries(
    Object.entries(envOuter).filter(
      ([name]) => !/_API_KEY$|_TOKEN$|^AWS_/.test(name),
    ),
  );
  return {
    ...envKeyless,
    XDG_RUNTIME_DIR: input.runtimeDir,
    FORCE_COLOR: '0', // plain text, so the output reads as the words it asserts
  };
};

/**
 * .what = the integration tier lets a suite that reads no key run on a host with no test key
 * .why = clamp for ehmpathy/rhachet#960. the tier's globalSetup once sourced the whole test
 *        manifest strictly, so an absent key no suite reads halted every suite before its
 *        first test. a suite that reads a key fails fast on its own (e.g.
 *        `genActor.brain.caseAskable` throws a ConstraintError with the unlock hint)
 */
describe('integrationTierKeyless', () => {
  given('[case1] a host where every test key is absent', () => {
    when('[t0] a suite that reads no key runs under the real integration config', () => {
      const result = useBeforeAll(async () => {
        const runtimeDir = genTempDir({ slug: 'keyless-clamp-runtime' });
        const child = spawnSync(
          JEST_BIN,
          ['-c', 'jest.integration.config.ts', '--testMatch', PROBE_KEYLESS],
          {
            cwd: TEST_REPO_ROOT,
            env: genKeylessEnv({ runtimeDir }),
            encoding: 'utf8', // eslint-disable-line @cspell/spellchecker -- node api
            timeout: 180_000,
          },
        );
        return {
          status: child.status,
          output: `${child.stdout ?? ''}${child.stderr ?? ''}`,
        };
      });

      then('the run passes', () => {
        expect(result.output).toContain('1 passed, 1 total');
        expect(result.status).toEqual(0);
      });

      then('the tier halts on no absent key', () => {
        expect(result.output).not.toContain('yet are strictly required');
      });
    });
  });
});
