import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { asSnapshotSafe } from '@/blackbox/.test/infra/invokeRhachetCliBinary';
import { killKeyrackDaemonForTests } from '@/blackbox/.test/infra/killKeyrackDaemonForTests';

/**
 * .what = acceptance tests for SDK keyrack.get
 * .why = verify slug construction and allow.dangerous option via SDK
 */
describe('keyrack.get', () => {
  // kill any stale daemon to ensure fresh daemon with current code
  beforeAll(() => killKeyrackDaemonForTests());

  // path to rhachet dist (for import in test module)
  const rhachetDistPath = resolve(
    process.cwd(),
    'dist',
    'contract',
    'sdk.keyrack.js',
  );

  given('[case1] slug construction for env=sudo', () => {
    const envKey = '__TEST_SDK_SUDO_KEY__';
    const envValue = 'sudo-secret-value';

    when('[t0] keyrack.get with env=sudo and key in env', () => {
      const result = useBeforeAll(async () => {
        // create temp repo with node_modules symlink and git init
        const testDir = genTempDir({
          slug: 'keyrack-sdk-sudo',
          symlink: [{ at: 'node_modules', to: 'node_modules' }],
          git: true,
        });

        // create .agent/keyrack.yml with key in env.sudo
        const agentDir = join(testDir, '.agent');
        spawnSync('mkdir', ['-p', agentDir]);
        writeFileSync(
          join(agentDir, 'keyrack.yml'),
          `org: testorg

env.sudo:
  - ${envKey}
`,
        );

        // commit keyrack.yml so git root detection works
        spawnSync('git', ['add', '.'], { cwd: testDir });
        spawnSync('git', ['commit', '-m', 'add keyrack.yml'], { cwd: testDir });

        // create test module that calls keyrack.get
        const modulePath = join(testDir, 'test-sudo.mjs');
        writeFileSync(
          modulePath,
          `
import { keyrack } from '${rhachetDistPath}';

const result = await keyrack.get({ for: { key: '${envKey}' }, env: 'sudo' });
console.log(JSON.stringify(result, null, 2));
`,
        );

        // run module with env var set
        const spawnResult = spawnSync('node', [modulePath], {
          cwd: testDir,
          encoding: 'utf8', // eslint-disable-line @cspell/spellchecker -- node api
          env: {
            ...process.env,
            HOME: testDir,
            XDG_RUNTIME_DIR: join(testDir, '.xdg-runtime'),
            [envKey]: envValue,
          },
        });

        return {
          status: spawnResult.status,
          stdout: spawnResult.stdout,
          stderr: spawnResult.stderr,
        };
      });

      then('exits with code 0', () => {
        expect(result.status).toEqual(0);
      });

      then('slug uses sudo env', () => {
        const parsed = JSON.parse(result.stdout);
        expect(parsed.attempt?.grant?.slug).toEqual(`testorg.sudo.${envKey}`);
      });

      then('status is granted', () => {
        const parsed = JSON.parse(result.stdout);
        expect(parsed.attempt?.status).toEqual('granted');
      });

      then('secret value matches env var', () => {
        const parsed = JSON.parse(result.stdout);
        expect(parsed.attempt?.grant?.key?.secret).toEqual(envValue);
      });

      then('emit.stdout contains formatted output', () => {
        const parsed = JSON.parse(result.stdout);
        expect(parsed.emit?.stdout).toBeDefined();
        expect(parsed.emit.stdout).toContain('🔐 keyrack');
        expect(parsed.emit.stdout).toContain('granted');
      });
    });
  });

  given('[case2] slug construction for env=prep', () => {
    const envKey = '__TEST_SDK_PREP_KEY__';
    const envValue = 'prep-secret-value';

    when('[t0] keyrack.get with env=prep and key in env', () => {
      const result = useBeforeAll(async () => {
        // create temp repo with node_modules symlink and git init
        const testDir = genTempDir({
          slug: 'keyrack-sdk-prep',
          symlink: [{ at: 'node_modules', to: 'node_modules' }],
          git: true,
        });

        // create .agent/keyrack.yml with key in env.prep
        const agentDir = join(testDir, '.agent');
        spawnSync('mkdir', ['-p', agentDir]);
        writeFileSync(
          join(agentDir, 'keyrack.yml'),
          `org: testorg

env.prep:
  - ${envKey}
`,
        );

        // commit keyrack.yml so git root detection works
        spawnSync('git', ['add', '.'], { cwd: testDir });
        spawnSync('git', ['commit', '-m', 'add keyrack.yml'], { cwd: testDir });

        // create test module that calls keyrack.get
        const modulePath = join(testDir, 'test-prep.mjs');
        writeFileSync(
          modulePath,
          `
import { keyrack } from '${rhachetDistPath}';

const result = await keyrack.get({ for: { key: '${envKey}' }, env: 'prep' });
console.log(JSON.stringify(result, null, 2));
`,
        );

        // run module with env var set
        const spawnResult = spawnSync('node', [modulePath], {
          cwd: testDir,
          encoding: 'utf8', // eslint-disable-line @cspell/spellchecker -- node api
          env: {
            ...process.env,
            HOME: testDir,
            XDG_RUNTIME_DIR: join(testDir, '.xdg-runtime'),
            [envKey]: envValue,
          },
        });

        return {
          status: spawnResult.status,
          stdout: spawnResult.stdout,
          stderr: spawnResult.stderr,
        };
      });

      then('exits with code 0', () => {
        expect(result.status).toEqual(0);
      });

      then('slug uses prep env', () => {
        const parsed = JSON.parse(result.stdout);
        expect(parsed.attempt?.grant?.slug).toEqual(`testorg.prep.${envKey}`);
      });

      then('status is granted', () => {
        const parsed = JSON.parse(result.stdout);
        expect(parsed.attempt?.status).toEqual('granted');
      });
    });
  });

  given('[case3] allow.dangerous bypasses firewall', () => {
    // use a key that looks like a github pat (ghp_*) which triggers firewall
    // pattern: /^ghp_[a-zA-Z0-9]{36}$/ - exactly 36 alphanumeric chars after ghp_
    const dangerousKey = 'GHP_DANGEROUS_TOKEN';
    const dangerousValue = 'ghp' + '_ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghij';

    when('[t0] keyrack.get without allow.dangerous on dangerous token', () => {
      const result = useBeforeAll(async () => {
        // create temp repo with node_modules symlink and git init
        const testDir = genTempDir({
          slug: 'keyrack-sdk-blocked',
          symlink: [{ at: 'node_modules', to: 'node_modules' }],
          git: true,
        });

        // create .agent/keyrack.yml with dangerous key
        const agentDir = join(testDir, '.agent');
        spawnSync('mkdir', ['-p', agentDir]);
        writeFileSync(
          join(agentDir, 'keyrack.yml'),
          `org: testorg

env.test:
  - ${dangerousKey}
`,
        );

        // commit keyrack.yml so git root detection works
        spawnSync('git', ['add', '.'], { cwd: testDir });
        spawnSync('git', ['commit', '-m', 'add keyrack.yml'], { cwd: testDir });

        // create test module that calls keyrack.get WITHOUT allow.dangerous
        const modulePath = join(testDir, 'test-blocked.mjs');
        writeFileSync(
          modulePath,
          `
import { keyrack } from '${rhachetDistPath}';

const result = await keyrack.get({ for: { key: '${dangerousKey}' }, env: 'test' });
console.log(JSON.stringify(result, null, 2));
`,
        );

        // run module with dangerous-looking env var
        const spawnResult = spawnSync('node', [modulePath], {
          cwd: testDir,
          encoding: 'utf8', // eslint-disable-line @cspell/spellchecker -- node api
          env: {
            ...process.env,
            HOME: testDir,
            XDG_RUNTIME_DIR: join(testDir, '.xdg-runtime'),
            [dangerousKey]: dangerousValue,
          },
        });

        return {
          status: spawnResult.status,
          stdout: spawnResult.stdout,
          stderr: spawnResult.stderr,
        };
      });

      then('exits with code 0', () => {
        // sdk returns result, does not exit non-zero
        expect(result.status).toEqual(0);
      });

      then('status is blocked', () => {
        const parsed = JSON.parse(result.stdout);
        expect(parsed.attempt?.status).toEqual('blocked');
      });

      then('reasons mention dangerous token', () => {
        const parsed = JSON.parse(result.stdout);
        expect(parsed.attempt?.reasons).toBeDefined();
        expect(parsed.attempt.reasons.length).toBeGreaterThan(0);
        expect(
          parsed.attempt.reasons.some((r: string) => r.includes('ghp_')),
        ).toBe(true);
      });

      then('emit.stdout contains blocked status', () => {
        const parsed = JSON.parse(result.stdout);
        expect(parsed.emit?.stdout).toBeDefined();
        expect(parsed.emit.stdout).toContain('🔐 keyrack');
        expect(parsed.emit.stdout).toContain('blocked');
      });
    });

    when('[t1] keyrack.get WITH allow.dangerous on dangerous token', () => {
      const result = useBeforeAll(async () => {
        // create temp repo with node_modules symlink and git init
        const testDir = genTempDir({
          slug: 'keyrack-sdk-allowed',
          symlink: [{ at: 'node_modules', to: 'node_modules' }],
          git: true,
        });

        // create .agent/keyrack.yml with dangerous key
        const agentDir = join(testDir, '.agent');
        spawnSync('mkdir', ['-p', agentDir]);
        writeFileSync(
          join(agentDir, 'keyrack.yml'),
          `org: testorg

env.test:
  - ${dangerousKey}
`,
        );

        // commit keyrack.yml so git root detection works
        spawnSync('git', ['add', '.'], { cwd: testDir });
        spawnSync('git', ['commit', '-m', 'add keyrack.yml'], { cwd: testDir });

        // create test module that calls keyrack.get WITH allow.dangerous
        const modulePath = join(testDir, 'test-allowed.mjs');
        writeFileSync(
          modulePath,
          `
import { keyrack } from '${rhachetDistPath}';

const result = await keyrack.get({
  for: { key: '${dangerousKey}' },
  env: 'test',
  allow: { dangerous: true },
});
console.log(JSON.stringify(result, null, 2));
`,
        );

        // run module with dangerous-looking env var
        const spawnResult = spawnSync('node', [modulePath], {
          cwd: testDir,
          encoding: 'utf8', // eslint-disable-line @cspell/spellchecker -- node api
          env: {
            ...process.env,
            HOME: testDir,
            XDG_RUNTIME_DIR: join(testDir, '.xdg-runtime'),
            [dangerousKey]: dangerousValue,
          },
        });

        return {
          status: spawnResult.status,
          stdout: spawnResult.stdout,
          stderr: spawnResult.stderr,
          dangerousValue,
        };
      });

      then('exits with code 0', () => {
        expect(result.status).toEqual(0);
      });

      then('status is granted', () => {
        const parsed = JSON.parse(result.stdout);
        expect(parsed.attempt?.status).toEqual('granted');
      });

      then('secret value is returned', () => {
        const parsed = JSON.parse(result.stdout);
        expect(parsed.attempt?.grant?.key?.secret).toEqual(
          result.dangerousValue,
        );
      });
    });
  });

  /**
   * SECURITY: org mismatch is a fail-fast constraint
   *
   * prevents cross-org credential access — if a user passes org param
   * that doesn't match the manifest's org, reject immediately.
   * this ensures credentials stay within their declared org boundary.
   */
  given('[case4] org mismatch throws ConstraintError', () => {
    when('[t0] keyrack.get with org that does not match manifest', () => {
      const result = useBeforeAll(async () => {
        // create temp repo with node_modules symlink and git init
        const testDir = genTempDir({
          slug: 'keyrack-sdk-org-mismatch',
          symlink: [{ at: 'node_modules', to: 'node_modules' }],
          git: true,
        });

        // create .agent/keyrack.yml with org: testorg
        const agentDir = join(testDir, '.agent');
        spawnSync('mkdir', ['-p', agentDir]);
        writeFileSync(
          join(agentDir, 'keyrack.yml'),
          `org: testorg

env.test:
  - API_KEY
`,
        );

        // commit keyrack.yml so git root detection works
        spawnSync('git', ['add', '.'], { cwd: testDir });
        spawnSync('git', ['commit', '-m', 'add keyrack.yml'], { cwd: testDir });

        // create test module that calls keyrack.get with WRONG org
        const modulePath = join(testDir, 'test-org-mismatch.mjs');
        writeFileSync(
          modulePath,
          `
import { keyrack } from '${rhachetDistPath}';

try {
  const result = await keyrack.get({ for: { key: 'API_KEY' }, env: 'test', org: 'wrongorg' });
  console.log('unexpected success:', JSON.stringify(result));
} catch (error) {
  console.log('error.name:', error.name);
  console.log('error.message:', error.message);
  process.exit(error.code?.exit ?? 1);
}
`,
        );

        // run module
        const spawnResult = spawnSync('node', [modulePath], {
          cwd: testDir,
          encoding: 'utf8', // eslint-disable-line @cspell/spellchecker -- node api
          env: {
            ...process.env,
            HOME: testDir,
            XDG_RUNTIME_DIR: join(testDir, '.xdg-runtime'),
          },
        });

        return {
          status: spawnResult.status,
          stdout: spawnResult.stdout,
          stderr: spawnResult.stderr,
        };
      });

      then('exits with code 2 (constraint error)', () => {
        expect(result.status).toEqual(2);
      });

      then('error is ConstraintError', () => {
        expect(result.stdout).toContain('ConstraintError');
      });

      then('error message mentions org mismatch', () => {
        expect(result.stdout).toContain(
          "org 'wrongorg' is not on this manifest's org allowlist",
        );
        expect(result.stdout).toContain('testorg');
      });
    });
  });

  given('[case5] no manifest throws ConstraintError', () => {
    when('[t0] keyrack.get with raw key and no keyrack.yml', () => {
      const result = useBeforeAll(async () => {
        // create temp repo with node_modules symlink and git init - NO keyrack.yml
        const testDir = genTempDir({
          slug: 'keyrack-sdk-no-manifest',
          symlink: [{ at: 'node_modules', to: 'node_modules' }],
          git: true,
        });

        // create .agent dir but no keyrack.yml
        const agentDir = join(testDir, '.agent');
        spawnSync('mkdir', ['-p', agentDir]);

        // commit so git root detection works
        spawnSync('git', ['add', '.'], { cwd: testDir });
        spawnSync('git', ['commit', '-m', 'init'], {
          cwd: testDir,
          env: {
            ...process.env,
            GIT_AUTHOR_NAME: 'test',
            GIT_AUTHOR_EMAIL: 'test@test.com',
            GIT_COMMITTER_NAME: 'test',
            GIT_COMMITTER_EMAIL: 'test@test.com',
          },
        });

        // create test module that calls keyrack.get without manifest
        const modulePath = join(testDir, 'test-no-manifest.mjs');
        writeFileSync(
          modulePath,
          `
import { keyrack } from '${rhachetDistPath}';

try {
  const result = await keyrack.get({ for: { key: 'SOME_KEY' }, env: 'test' });
  console.log('unexpected success:', JSON.stringify(result));
} catch (error) {
  console.log('error.name:', error.name);
  console.log('error.message:', error.message);
  process.exit(error.code?.exit ?? 1);
}
`,
        );

        // run module
        const spawnResult = spawnSync('node', [modulePath], {
          cwd: testDir,
          encoding: 'utf8', // eslint-disable-line @cspell/spellchecker -- node api
          env: {
            ...process.env,
            HOME: testDir,
            XDG_RUNTIME_DIR: join(testDir, '.xdg-runtime'),
          },
        });

        return {
          status: spawnResult.status,
          stdout: spawnResult.stdout,
          stderr: spawnResult.stderr,
        };
      });

      then('exits with code 2 (constraint error)', () => {
        expect(result.status).toEqual(2);
      });

      then('error is ConstraintError', () => {
        // error.message contains ConstraintError prefix from helpful-errors
        expect(result.stdout).toContain('ConstraintError');
      });

      then('error message mentions keyrack.yml', () => {
        expect(result.stdout).toContain('keyrack.yml');
      });

      then('error message mentions full slug format', () => {
        expect(result.stdout).toContain('full slug format');
      });
    });

    when('[t1] keyrack.get with raw key, env=sudo, and no keyrack.yml', () => {
      const result = useBeforeAll(async () => {
        // create temp repo with node_modules symlink and git init - NO keyrack.yml
        const testDir = genTempDir({
          slug: 'keyrack-sdk-no-manifest-sudo',
          symlink: [{ at: 'node_modules', to: 'node_modules' }],
          git: true,
        });

        // create .agent dir but no keyrack.yml
        const agentDir = join(testDir, '.agent');
        spawnSync('mkdir', ['-p', agentDir]);

        // commit so git root detection works
        spawnSync('git', ['add', '.'], { cwd: testDir });
        spawnSync('git', ['commit', '-m', 'init'], {
          cwd: testDir,
          env: {
            ...process.env,
            GIT_AUTHOR_NAME: 'test',
            GIT_AUTHOR_EMAIL: 'test@test.com',
            GIT_COMMITTER_NAME: 'test',
            GIT_COMMITTER_EMAIL: 'test@test.com',
          },
        });

        // create test module that calls keyrack.get with env=sudo
        const modulePath = join(testDir, 'test-no-manifest-sudo.mjs');
        writeFileSync(
          modulePath,
          `
import { keyrack } from '${rhachetDistPath}';

try {
  const result = await keyrack.get({ for: { key: 'SUDO_KEY' }, env: 'sudo' });
  console.log('unexpected success:', JSON.stringify(result));
} catch (error) {
  console.log('error.name:', error.name);
  console.log('error.message:', error.message);
  process.exit(error.code?.exit ?? 1);
}
`,
        );

        // run module
        const spawnResult = spawnSync('node', [modulePath], {
          cwd: testDir,
          encoding: 'utf8', // eslint-disable-line @cspell/spellchecker -- node api
          env: {
            ...process.env,
            HOME: testDir,
            XDG_RUNTIME_DIR: join(testDir, '.xdg-runtime'),
          },
        });

        return {
          status: spawnResult.status,
          stdout: spawnResult.stdout,
          stderr: spawnResult.stderr,
        };
      });

      then('exits with code 2 (constraint error)', () => {
        expect(result.status).toEqual(2);
      });

      then('error message mentions --org @all', () => {
        expect(result.stdout).toContain('--org @all');
      });
    });
  });

  /**
   * .what = the built contract accepts the with.unlock opt-in
   * .why = proves the v2 opt-in flows through dist without breaking an
   *        available get. note: acceptance keys are env-backed, so a true
   *        vault unlock is unobservable here — this case proves the built
   *        contract ACCEPTS with.unlock and still returns granted, not a
   *        genuine vault unlock (that path is covered by integration).
   */
  given('[case6] with.unlock opt-in flows through the built contract', () => {
    const envKey = '__TEST_SDK_UNLOCK_KEY__';
    const envValue = 'unlock-opt-in-value';

    when('[t0] keyrack.get with with.unlock=true on an env-backed key', () => {
      const result = useBeforeAll(async () => {
        // create temp repo with node_modules symlink and git init
        const testDir = genTempDir({
          slug: 'keyrack-sdk-unlock',
          symlink: [{ at: 'node_modules', to: 'node_modules' }],
          git: true,
        });

        // create .agent/keyrack.yml with key in env.test
        const agentDir = join(testDir, '.agent');
        spawnSync('mkdir', ['-p', agentDir]);
        writeFileSync(
          join(agentDir, 'keyrack.yml'),
          `org: testorg

env.test:
  - ${envKey}
`,
        );

        // commit keyrack.yml so git root detection works
        spawnSync('git', ['add', '.'], { cwd: testDir });
        spawnSync('git', ['commit', '-m', 'add keyrack.yml'], { cwd: testDir });

        // create test module that calls keyrack.get with the unlock opt-in
        const modulePath = join(testDir, 'test-unlock.mjs');
        writeFileSync(
          modulePath,
          `
import { keyrack } from '${rhachetDistPath}';

const result = await keyrack.get({ for: { key: '${envKey}' }, env: 'test', with: { unlock: true } });
console.log(JSON.stringify(result, null, 2));
`,
        );

        // run module with env var set
        const spawnResult = spawnSync('node', [modulePath], {
          cwd: testDir,
          encoding: 'utf8', // eslint-disable-line @cspell/spellchecker -- node api
          env: {
            ...process.env,
            HOME: testDir,
            XDG_RUNTIME_DIR: join(testDir, '.xdg-runtime'),
            [envKey]: envValue,
          },
        });

        return {
          status: spawnResult.status,
          stdout: spawnResult.stdout,
          stderr: spawnResult.stderr,
        };
      });

      then('exits with code 0', () => {
        expect(result.status).toEqual(0);
      });

      then('status is granted (opt-in does not break an available get)', () => {
        const parsed = JSON.parse(result.stdout);
        expect(parsed.attempt?.status).toEqual('granted');
      });

      then('secret value matches env var', () => {
        const parsed = JSON.parse(result.stdout);
        expect(parsed.attempt?.grant?.key?.secret).toEqual(envValue);
      });
    });
  });

  /**
   * .what = SDK parity for the camp env — the wish's new env, via keyrack.get
   * .why = the CLI acceptance tests prove `--env camp` is accepted across commands;
   *        keyrack.get is the SDK contract that also handles env (it constructs the
   *        slug from `env`, a path that reads isValidKeyrackEnv). this case gives the
   *        camp scenario SDK parity: camp flows through the built contract and
   *        constructs the correct `testorg.camp.<key>` slug, same as prep/sudo above.
   */
  given('[case7] slug construction for env=camp', () => {
    const envKey = '__TEST_SDK_CAMP_KEY__';
    const envValue = 'camp-secret-value';

    when('[t0] keyrack.get with env=camp and key in env', () => {
      const result = useBeforeAll(async () => {
        // create temp repo with node_modules symlink and git init
        const testDir = genTempDir({
          slug: 'keyrack-sdk-camp',
          symlink: [{ at: 'node_modules', to: 'node_modules' }],
          git: true,
        });

        // create .agent/keyrack.yml with key in env.camp
        const agentDir = join(testDir, '.agent');
        spawnSync('mkdir', ['-p', agentDir]);
        writeFileSync(
          join(agentDir, 'keyrack.yml'),
          `org: testorg

env.camp:
  - ${envKey}
`,
        );

        // commit keyrack.yml so git root detection works
        spawnSync('git', ['add', '.'], { cwd: testDir });
        spawnSync('git', ['commit', '-m', 'add keyrack.yml'], { cwd: testDir });

        // create test module that calls keyrack.get with env=camp
        const modulePath = join(testDir, 'test-camp.mjs');
        writeFileSync(
          modulePath,
          `
import { keyrack } from '${rhachetDistPath}';

const result = await keyrack.get({ for: { key: '${envKey}' }, env: 'camp' });
console.log(JSON.stringify(result, null, 2));
`,
        );

        // run module with env var set
        const spawnResult = spawnSync('node', [modulePath], {
          cwd: testDir,
          encoding: 'utf8', // eslint-disable-line @cspell/spellchecker -- node api
          env: {
            ...process.env,
            HOME: testDir,
            XDG_RUNTIME_DIR: join(testDir, '.xdg-runtime'),
            [envKey]: envValue,
          },
        });

        return {
          status: spawnResult.status,
          stdout: spawnResult.stdout,
          stderr: spawnResult.stderr,
        };
      });

      then('exits with code 0 (camp is accepted by the SDK contract)', () => {
        expect(result.status).toEqual(0);
      });

      then('slug uses camp env', () => {
        const parsed = JSON.parse(result.stdout);
        expect(parsed.attempt?.grant?.slug).toEqual(`testorg.camp.${envKey}`);
      });

      then('status is granted', () => {
        const parsed = JSON.parse(result.stdout);
        expect(parsed.attempt?.status).toEqual('granted');
      });

      then('secret value matches env var', () => {
        const parsed = JSON.parse(result.stdout);
        expect(parsed.attempt?.grant?.key?.secret).toEqual(envValue);
      });

      then('emit.stdout matches snapshot', () => {
        const parsed = JSON.parse(result.stdout);
        // redact the secret + any volatile fields for a stable contract snapshot
        const snapped = asSnapshotSafe(
          parsed.emit.stdout.split(envValue).join('__SECRET__'),
        );
        expect(snapped).toMatchSnapshot();
      });
    });
  });

  /**
   * .what = a member of the org allowlist read via the sdk
   * .why = the sdk is a consumer surface like the cli; a member read must re-slug to the
   *        member org and grant, never refuse as a mismatch nor fall back to the default
   */
  given('[case8] a manifest whose org: is [testorg, bhanya]', () => {
    const envKey = '__TEST_SDK_MEMBER_KEY__';
    const envValue = 'member-secret-value';

    when('[t0] keyrack.get with org=bhanya, a non-default member', () => {
      const result = useBeforeAll(async () => {
        // create temp repo with node_modules symlink and git init
        const testDir = genTempDir({
          slug: 'keyrack-sdk-member',
          symlink: [{ at: 'node_modules', to: 'node_modules' }],
          git: true,
        });

        // create .agent/keyrack.yml with an org allowlist
        const agentDir = join(testDir, '.agent');
        spawnSync('mkdir', ['-p', agentDir]);
        writeFileSync(
          join(agentDir, 'keyrack.yml'),
          `org:
  - testorg
  - bhanya

env.prep:
  - ${envKey}
`,
        );

        // commit keyrack.yml so git root detection works
        spawnSync('git', ['add', '.'], { cwd: testDir });
        spawnSync('git', ['commit', '-m', 'add keyrack.yml'], { cwd: testDir });

        // create test module that calls keyrack.get with the member org
        const modulePath = join(testDir, 'test-member.mjs');
        writeFileSync(
          modulePath,
          `
import { keyrack } from '${rhachetDistPath}';

const result = await keyrack.get({ for: { key: '${envKey}' }, env: 'prep', org: 'bhanya' });
console.log(JSON.stringify(result, null, 2));
`,
        );

        // run module with env var set
        const spawnResult = spawnSync('node', [modulePath], {
          cwd: testDir,
          encoding: 'utf8', // eslint-disable-line @cspell/spellchecker -- node api
          env: {
            ...process.env,
            HOME: testDir,
            XDG_RUNTIME_DIR: join(testDir, '.xdg-runtime'),
            [envKey]: envValue,
          },
        });

        return {
          status: spawnResult.status,
          stdout: spawnResult.stdout,
          stderr: spawnResult.stderr,
        };
      });

      then('exits with code 0, never an org mismatch', () => {
        expect(result.status).toEqual(0);
      });

      then('slug uses the member org, never the default', () => {
        const parsed = JSON.parse(result.stdout);
        expect(parsed.attempt?.grant?.slug).toEqual(`bhanya.prep.${envKey}`);
      });

      then('status is granted', () => {
        const parsed = JSON.parse(result.stdout);
        expect(parsed.attempt?.status).toEqual('granted');
      });

      then('emit.stdout matches snapshot', () => {
        const parsed = JSON.parse(result.stdout);
        // redact the secret + any volatile fields for a stable contract snapshot
        const snapped = asSnapshotSafe(
          parsed.emit.stdout.split(envValue).join('__SECRET__'),
        );
        expect(snapped).toMatchSnapshot();
      });
    });
  });
});
