import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { envIsolated } from '@/blackbox/.test/infra/envIsolated';
import { genKeyrackRuntimeDir } from '@/blackbox/.test/infra/genKeyrackRuntimeDir';
import {
  asSnapshotSafe,
  invokeRhachetCliBinary,
} from '@/blackbox/.test/infra/invokeRhachetCliBinary';
import { killKeyrackDaemonForTests } from '@/blackbox/.test/infra/killKeyrackDaemonForTests';

/**
 * .what = the sdk-grain twin of `blackbox/cli/keyrack.all-covers-every-org`
 * .why = `keyrack.source()` is a contract of its own: a consumer's jest setup calls it, never the
 *        cli. so an `@all` key that answers an org demand must be proven here too, or the sdk path
 *        could regress while the cli suite stays green
 *
 * .note = each given builds its own temp repo, and every call in it shares that repo as HOME and
 *         one runtime dir, so the seed, the unlock, and the sdk read all reach one daemon
 * .note = the key name is unique to this file. the spawn env merges `process.env`, so a common
 *         name a developer exports would answer from the env var and mask a daemon miss
 */
const KEY = '__TEST_SDK_ALL_COVERS_EVERY_ORG__';
const OWNER = 'allcovers';

// anchored to this file, so the path is right wherever jest was launched from
const sdkModulePath = join(
  __dirname,
  '..',
  '..',
  'dist',
  'contract',
  'sdk.keyrack.js',
);

/**
 * .what = a temp repo whose manifest demands KEY under org `testorg`, with an owner host ready
 * .why = the demand is a real org's, so only an `@all` key the host has set can answer it
 */
const genRepoThatDemandsKey = (input: { slug: string }) => {
  const testDir = genTempDir({
    slug: input.slug,
    symlink: [{ at: 'node_modules', to: 'node_modules' }],
    git: true,
  });
  mkdirSync(join(testDir, '.agent'), { recursive: true });
  writeFileSync(
    join(testDir, '.agent', 'keyrack.yml'),
    `org: testorg

env.test:
  - ${KEY}
`,
  );
  spawnSync('git', ['add', '.'], { cwd: testDir });
  spawnSync('git', ['commit', '-m', 'add keyrack.yml'], { cwd: testDir });
  const env = {
    ...envIsolated(testDir),
    XDG_RUNTIME_DIR: genKeyrackRuntimeDir({ dir: testDir }),
  };
  // an owner host is sealed to the ssh key in HOME, and the temp HOME has none
  mkdirSync(join(testDir, '.ssh'), { recursive: true });
  spawnSync('ssh-keygen', [
    '-t',
    'ed25519',
    '-f',
    join(testDir, '.ssh', 'id_ed25519'),
    '-N',
    '',
    '-q',
  ]);
  const init = invokeRhachetCliBinary({
    args: ['keyrack', 'init', '--owner', OWNER],
    cwd: testDir,
    env,
  });
  return { testDir, env, init };
};

/**
 * .what = set one key, under the org and env given, into the owner's os.direct vault
 * .why = each given seeds the host through the published cli, as an operator would
 */
const setKeyIntoVault = (input: {
  repo: { testDir: string; env: Record<string, string | undefined> };
  org: string;
  env: string;
  key: string;
  value: string;
}) =>
  invokeRhachetCliBinary({
    args: [
      'keyrack',
      'set',
      '--owner',
      OWNER,
      '--key',
      input.key,
      '--env',
      input.env,
      '--org',
      input.org,
      '--mech',
      'PERMANENT_VIA_REPLICA',
      '--vault',
      'os.direct',
      '--json',
    ],
    cwd: input.repo.testDir,
    env: input.repo.env,
    stdin: `${input.value}\n`,
    logOnError: false,
  });

/**
 * .what = call `keyrack.source()` in a real node child, with no unlock first
 * .why = the call a consumer's jest setup makes; with no unlock, a key the host has set is locked
 */
const sourceViaSdk = (input: {
  repo: { testDir: string; env: Record<string, string | undefined> };
}) => {
  const modulePath = join(input.repo.testDir, 'test-all-covers.mjs');
  writeFileSync(
    modulePath,
    `
import { keyrack } from '${sdkModulePath}';

keyrack.source({ env: 'test', owner: '${OWNER}' });
console.log('sourced:', process.env.${KEY} || 'undefined');
`,
  );
  const sourced = spawnSync('node', [modulePath], {
    cwd: input.repo.testDir,
    env: { ...process.env, ...input.repo.env },
  });
  return {
    status: sourced.status,
    stdout: sourced.stdout.toString(),
    stderr: sourced.stderr.toString(),
  };
};

/**
 * .what = unlock the repo's demands, then call `keyrack.source()` in a real node child
 * .why = the two steps a consumer's jest setup takes, in the order it takes them
 */
const unlockThenSourceViaSdk = (input: {
  repo: { testDir: string; env: Record<string, string | undefined> };
}) => {
  const unlock = invokeRhachetCliBinary({
    args: ['keyrack', 'unlock', '--owner', OWNER, '--env', 'test'],
    cwd: input.repo.testDir,
    env: input.repo.env,
    logOnError: false,
  });
  return { unlock, source: sourceViaSdk({ repo: input.repo }) };
};

describe('keyrack.source() @all covers every org', () => {
  // kill any stale daemon to ensure fresh daemon with current code
  beforeAll(() => killKeyrackDaemonForTests());

  given('[case1] the host has the key ONLY under @all, at the same env', () => {
    const scene = useBeforeAll(async () => {
      const repo = genRepoThatDemandsKey({ slug: 'keyrack-sdk-allcovers-1' });
      const set = setKeyIntoVault({
        repo,
        org: '@all',
        env: 'test',
        key: KEY,
        value: 'value-from-all-test',
      });
      return { repo, set, ...unlockThenSourceViaSdk({ repo }) };
    });

    then('the owner host and the @all key are set', () => {
      expect({
        init: scene.repo.init.status,
        set: scene.set.status,
        unlock: scene.unlock.status,
      }).toEqual({ init: 0, set: 0, unlock: 0 });
    });

    when('[t0] keyrack.source() runs in strict mode', () => {
      then('the strict gate passes', () => {
        expect({
          status: scene.source.status,
          stderr: scene.source.stderr,
        }).toEqual({ status: 0, stderr: '' });
      });

      then('the @all value lands in process.env under the bare key name', () => {
        expect(scene.source.stdout).toContain('sourced: value-from-all-test');
      });

      then('stdout matches snapshot', () => {
        expect(asSnapshotSafe(scene.source.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case2] the host has the key under BOTH the repo org and @all', () => {
    const scene = useBeforeAll(async () => {
      const repo = genRepoThatDemandsKey({ slug: 'keyrack-sdk-allcovers-2' });
      const setAll = setKeyIntoVault({
        repo,
        org: '@all',
        env: 'test',
        key: KEY,
        value: 'value-from-all-test',
      });
      const setOrg = setKeyIntoVault({
        repo,
        org: 'testorg',
        env: 'test',
        key: KEY,
        value: 'value-from-testorg-test',
      });
      return { repo, setAll, setOrg, ...unlockThenSourceViaSdk({ repo }) };
    });

    then('both keys are set', () => {
      expect({
        all: scene.setAll.status,
        org: scene.setOrg.status,
      }).toEqual({ all: 0, org: 0 });
    });

    when('[t0] keyrack.source() runs in strict mode', () => {
      then('the exact org key wins — shot 1 outranks shot 3', () => {
        expect({
          status: scene.source.status,
          stderr: scene.source.stderr,
        }).toEqual({ status: 0, stderr: '' });
        expect(scene.source.stdout).toContain(
          'sourced: value-from-testorg-test',
        );
      });

      then('stdout matches snapshot', () => {
        expect(asSnapshotSafe(scene.source.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case3] the host has an @all key only at another env', () => {
    const scene = useBeforeAll(async () => {
      const repo = genRepoThatDemandsKey({ slug: 'keyrack-sdk-allcovers-3' });
      const set = setKeyIntoVault({
        repo,
        org: '@all',
        env: 'prod',
        key: KEY,
        value: 'value-from-all-prod',
      });
      return { repo, set, ...unlockThenSourceViaSdk({ repo }) };
    });

    then('the near-miss key is set', () => {
      expect(scene.set.status).toEqual(0);
    });

    when('[t0] keyrack.source() runs in strict mode', () => {
      then('the strict gate refuses with exit 2', () => {
        expect(scene.source.status).toEqual(2);
      });

      then('no near-miss value lands, and the child never reaches its log line', () => {
        expect(scene.source.stdout).not.toContain('value-from-all-');
        expect(scene.source.stdout).not.toContain('sourced:');
      });

      then('the refusal names the demanded key', () => {
        expect(scene.source.stderr).toContain(KEY);
      });

      // .note = the flat `tip:` leaf is the extant keyrack shape, snapped to pin the command it
      //         names and never to sanction the shape; a repair of the tip node moves this
      //         snapshot in the same change
      then('the refusal render on stderr matches snapshot', () => {
        expect(asSnapshotSafe(scene.source.stderr)).toMatchSnapshot();
      });

      then('the stdout stream matches snapshot, so a stray line shows', () => {
        expect(asSnapshotSafe(scene.source.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case4] the host has the key ONLY under @all, at env=all', () => {
    const scene = useBeforeAll(async () => {
      const repo = genRepoThatDemandsKey({ slug: 'keyrack-sdk-allcovers-4' });
      const set = setKeyIntoVault({
        repo,
        org: '@all',
        env: 'all',
        key: KEY,
        value: 'value-from-all-all',
      });
      return { repo, set, ...unlockThenSourceViaSdk({ repo }) };
    });

    then('the @all.all key is set', () => {
      expect(scene.set.status).toEqual(0);
    });

    when('[t0] keyrack.source() runs in strict mode', () => {
      then('the strict gate passes and the @all.all value lands — shot 4 answers', () => {
        expect({
          status: scene.source.status,
          stderr: scene.source.stderr,
        }).toEqual({ status: 0, stderr: '' });
        expect(scene.source.stdout).toContain('sourced: value-from-all-all');
      });

      then('stdout matches snapshot', () => {
        expect(asSnapshotSafe(scene.source.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case5] the host has an @all key only under another name', () => {
    const scene = useBeforeAll(async () => {
      const repo = genRepoThatDemandsKey({ slug: 'keyrack-sdk-allcovers-5' });
      const set = setKeyIntoVault({
        repo,
        org: '@all',
        env: 'test',
        key: `${KEY}_OTHER`,
        value: 'value-from-all-test-other',
      });
      return { repo, set, ...unlockThenSourceViaSdk({ repo }) };
    });

    then('the near-miss key is set', () => {
      expect(scene.set.status).toEqual(0);
    });

    when('[t0] keyrack.source() runs in strict mode', () => {
      then('the strict gate refuses with exit 2, and no near-miss value lands', () => {
        expect(scene.source.status).toEqual(2);
        expect(scene.source.stdout).not.toContain('value-from-all-');
        expect(scene.source.stderr).toContain(KEY);
      });

      then('the refusal render on stderr is snapped', () => {
        expect(asSnapshotSafe(scene.source.stderr)).toMatchSnapshot();
      });

      then('the refusal render on stdout is snapped, so a stray line shows', () => {
        expect(asSnapshotSafe(scene.source.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case6] the host has the @all key, and it is locked', () => {
    const scene = useBeforeAll(async () => {
      const repo = genRepoThatDemandsKey({ slug: 'keyrack-sdk-allcovers-6' });
      const set = setKeyIntoVault({
        repo,
        org: '@all',
        env: 'test',
        key: KEY,
        value: 'value-from-all-test',
      });
      return { repo, set, source: sourceViaSdk({ repo }) };
    });

    then('the @all key is set', () => {
      expect(scene.set.status).toEqual(0);
    });

    when('[t0] keyrack.source() runs in strict mode with no unlock first', () => {
      then('the strict gate refuses with exit 2, and no value lands', () => {
        expect(scene.source.status).toEqual(2);
        expect(scene.source.stdout).not.toContain('value-from-all-test');
      });

      then('the refusal reads locked, never absent', () => {
        expect(scene.source.stderr).toContain('locked');
        expect(scene.source.stderr).not.toContain('absent');
      });

      then('the refusal render on stderr matches snapshot', () => {
        expect(asSnapshotSafe(scene.source.stderr)).toMatchSnapshot();
      });

      then('the refusal render on stdout matches snapshot', () => {
        expect(asSnapshotSafe(scene.source.stdout)).toMatchSnapshot();
      });
    });
  });
});
