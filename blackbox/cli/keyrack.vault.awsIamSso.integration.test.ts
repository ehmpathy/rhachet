import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { hostname } from 'node:os';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { MalfunctionError } from 'helpful-errors';
import { given, then, useBeforeAll, when } from 'test-fns';

import { envIsolated } from '@/blackbox/.test/infra/envIsolated';
import { genTestTempRepo } from '@/blackbox/.test/infra/genTestTempRepo';
import {
  invokeRhachetCliBinary,
  invokeRhachetCliBinaryAsync,
} from '@/blackbox/.test/infra/invokeRhachetCliBinary';
import { killKeyrackDaemonForTests } from '@/blackbox/.test/infra/killKeyrackDaemonForTests';
import { getOneAwsSsoLoginSlot } from '@src/domain.operations/keyrack/adapters/mechanisms/aws.sso/invokeAwsSsoLogin/getOneAwsSsoLoginSlot';

/**
 * .what = path to mock aws CLI executable
 * .why = placed on PATH ahead of real aws CLI for guided setup tests
 */
const MOCK_AWS_CLI_DIR = resolve(__dirname, '../.test/assets/mock-aws-cli');

/**
 * .what = path to the rhachet binary
 * .why = needed for pseudo-TTY invocation via the pty-with-answers wrapper
 */
const RHACHET_BIN = resolve(__dirname, '../../bin/run');

/**
 * .what = path to the PTY answer-feeder helper
 * .why = watches stdout for prompt patterns and sends answers on detection (not timing)
 */
const PTY_WITH_ANSWERS = resolve(__dirname, '../.test/assets/pty-with-answers.js');

/**
 * .what = env vars with mock aws CLI on PATH
 * .why = acceptance tests must be fully portable without real AWS credentials
 *
 * .note = mock aws responds to known subcommands (sts get-caller-identity, sso login, etc.)
 * .note = cases that call `set` need this because vaultAdapterAwsIamSso.set validates the profile
 */
/**
 * .what = strip pty control sequences from a guided-wizard stdout, then mask the host
 * .why = a pty run's stdout holds cursor moves and redraws; the snapshot must show the tree a
 *        human reads, never the escape noise that drew it
 */
const asPtySnapshotSafe = (stdout: string): string => {
  const stripped = stdout
    .replace(/\x1B\[[0-9;]*[A-Za-z]/g, '') // ANSI escape sequences
    .replace(/\x1B\]/g, '') // OSC sequences
    .replace(/\r/g, '') // carriage returns from PTY
    .replace(/·/g, '') // middle dots from PTY
    .replace(/[ \t]+$/gm, ''); // trim end-of-line spaces/tabs (not newlines)
  // trim PTY echo noise before tree header
  const treeStart = stripped.indexOf('\u{1F510}');
  return asHostSnapshotSafe(
    stripped.slice(treeStart >= 0 ? treeStart : 0).trim(),
  );
};

const envWithMockAws = (home: string) => ({
  ...envIsolated(home),
  PATH: `${MOCK_AWS_CLI_DIR}:${process.env.PATH}`,
  AWS_SDK_MOCK: '1', // skip SDK validation in mock mode
  // pin the device-code flow on any host: an ssh session never opens a local browser, and no
  // display, launcher, or windows desktop session of the host's may leak in to say otherwise
  SSH_CONNECTION: '203.0.113.1 50000 198.51.100.1 22',
  DISPLAY: undefined,
  WAYLAND_DISPLAY: undefined,
  BROWSER: undefined,
  SESSIONNAME: undefined,
});

/**
 * .what = sanitize unlock result for snapshot comparison
 * .why = expiresAt is dynamic and varies each run
 */
const asUnlockSnapshotSafe = (
  parsed: Record<string, unknown>,
): Record<string, unknown> => {
  const unlocked = parsed.unlocked as Array<Record<string, unknown>> | undefined;
  if (!unlocked) return parsed;
  return {
    ...parsed,
    unlocked: unlocked.map((key) => ({
      ...key,
      expiresAt: '__TIMESTAMP__',
    })),
  };
};

/**
 * .what = mask this box's hostname in the sso login prompt
 * .why = the prompt names the box that asked (asked by: <host>), which varies per host
 */
const asHostSnapshotSafe = (text: string): string =>
  text
    .split(hostname())
    .join('__HOSTNAME__')
    // an iso stamp (a cached sso token's expiry) is masked, so no snapshot holds a clock value
    .replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z/g, '__TIMESTAMP__');

/**
 * .what = a temp repo whose AWS_PROFILE key points at an sso-session profile, set as alice
 * .why = the detach, browser, and payload cases each need one; each case owns its own repo,
 *        so no case reads a login state another left
 */
const genRepoWithSsoKey = async (input?: { owner: string }) => {
  const r = await genTestTempRepo({ fixture: 'minimal' });
  // an owner's rack, where one is named; else the default rack
  const ownerArgs = input ? ['--owner', input.owner] : [];

  invokeRhachetCliBinary({
    args: ['keyrack', 'init', ...ownerArgs],
    cwd: r.path,
    env: { HOME: r.path },
  });

  const agentDir = `${r.path}/.agent`;
  if (!existsSync(agentDir)) mkdirSync(agentDir, { recursive: true });
  writeFileSync(
    `${agentDir}/keyrack.yml`,
    'org: testorg\n\nenv.test:\n  - AWS_PROFILE\n',
    'utf-8',
  );

  const awsDir = `${r.path}/.aws`;
  mkdirSync(awsDir, { recursive: true });
  writeFileSync(
    `${awsDir}/config`,
    [
      '[profile testorg.dev]',
      'sso_session = testorg-sso',
      'sso_account_id = 123456789012',
      'sso_role_name = AdministratorAccess',
      '',
      '[sso-session testorg-sso]',
      'sso_start_url = https://d-12345abcde.awsapps.com/start',
      'sso_region = us-east-1',
      '',
    ].join('\n'),
    'utf-8',
  );

  // pre-create host manifest entry (captures meta.awsSsoUsername = alice)
  invokeRhachetCliBinary({
    args: [
      'keyrack', 'set', '--key', 'AWS_PROFILE', '--env', 'test',
      '--vault', 'aws.config', '--exid', 'testorg.dev', ...ownerArgs,
    ],
    cwd: r.path,
    env: { ...envWithMockAws(r.path), MOCK_AWS_IDENTITY: 'alice' },
  });

  return r;
};

describe('keyrack vault aws.config', () => {
  // ensure mock aws executable is chmod +x (git may not preserve permissions)
  beforeAll(() => chmodSync(`${MOCK_AWS_CLI_DIR}/aws`, 0o755));

  /**
   * [uc1] list command with aws.config vault
   * shows configured keys with vault type
   */
  given('[case1] repo with aws.config vault configured', () => {
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'with-vault-aws-iam-sso' }),
    );

    when('[t0] keyrack list --json', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['keyrack', 'list', '--json'],
          cwd: repo.path,
          env: envIsolated(repo.path),
        }),
      );

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('output is valid json', () => {
        expect(() => JSON.parse(result.stdout)).not.toThrow();
      });

      then('json contains AWS_PROFILE with aws.config vault', () => {
        const parsed = JSON.parse(result.stdout);
        expect(parsed['testorg.test.AWS_PROFILE']).toBeDefined();
        expect(parsed['testorg.test.AWS_PROFILE'].vault).toEqual('aws.config');
      });

      then('json contains EPHEMERAL_VIA_AWS_SSO mech', () => {
        const parsed = JSON.parse(result.stdout);
        expect(parsed['testorg.test.AWS_PROFILE'].mech).toEqual(
          'EPHEMERAL_VIA_AWS_SSO',
        );
      });

      then('stdout matches snapshot', () => {
        const parsed = JSON.parse(result.stdout);
        // redact timestamps for stable snapshots
        const snapped = Object.fromEntries(
          Object.entries(parsed).map(([k, v]: [string, any]) => [
            k,
            {
              ...(v as Record<string, unknown>),
              createdAt: '__TIMESTAMP__',
              updatedAt: '__TIMESTAMP__',
            },
          ]),
        );
        expect(snapped).toMatchSnapshot();
      });
    });

    when('[t1] keyrack list (human readable)', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['keyrack', 'list'],
          cwd: repo.path,
          env: envIsolated(repo.path),
        }),
      );

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('output contains AWS_PROFILE', () => {
        expect(result.stdout).toContain('AWS_PROFILE');
      });

      then('output contains aws.config', () => {
        expect(result.stdout).toContain('aws.config');
      });

      then('stdout matches snapshot', () => {
        expect(asHostSnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });
  });

  /**
   * [uc2] set command creates new aws.config host entry
   */
  given('[case2] repo without host entry for a key', () => {
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'with-vault-aws-iam-sso' }),
    );

    when('[t0] keyrack set --key NEW_AWS_KEY --mech EPHEMERAL_VIA_AWS_SSO --vault aws.config', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: [
            'keyrack',
            'set',
            '--key',
            'NEW_AWS_KEY',
            '--env',
            'test',
            '--mech',
            'EPHEMERAL_VIA_AWS_SSO',
            '--vault',
            'aws.config',
            '--exid',
            'testorg-test',
            '--json',
          ],
          cwd: repo.path,
          env: envWithMockAws(repo.path),
        }),
      );

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('output contains configured key', () => {
        const parsed = JSON.parse(result.stdout);
        // single result returned as object, not array
        const entry = Array.isArray(parsed) ? parsed[0] : parsed;
        expect(entry.slug).toEqual('testorg.test.NEW_AWS_KEY');
        expect(entry.mech).toEqual('EPHEMERAL_VIA_AWS_SSO');
        expect(entry.vault).toEqual('aws.config');
      });

      then('stdout matches snapshot', () => {
        const parsed = JSON.parse(result.stdout);
        const entry = Array.isArray(parsed) ? parsed[0] : parsed;
        const snapped = {
          ...entry,
          createdAt: '__TIMESTAMP__',
          updatedAt: '__TIMESTAMP__',
        };
        expect(snapped).toMatchSnapshot();
      });
    });

    when('[t1] keyrack list after set', () => {
      // first set the key
      const setResult = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: [
            'keyrack',
            'set',
            '--key',
            'ANOTHER_AWS_KEY',
            '--env',
            'test',
            '--mech',
            'EPHEMERAL_VIA_AWS_SSO',
            '--vault',
            'aws.config',
            '--exid',
            'testorg-test',
            '--json',
          ],
          cwd: repo.path,
          env: envWithMockAws(repo.path),
        }),
      );

      then('set stdout matches snapshot', () => {
        const parsed = JSON.parse(setResult.stdout);
        const entry = Array.isArray(parsed) ? parsed[0] : parsed;
        const snapped = {
          ...entry,
          createdAt: '__TIMESTAMP__',
          updatedAt: '__TIMESTAMP__',
        };
        expect(snapped).toMatchSnapshot();
      });

      const listResult = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['keyrack', 'list', '--json'],
          cwd: repo.path,
          env: envIsolated(repo.path),
        }),
      );

      then('list shows the new key', () => {
        const parsed = JSON.parse(listResult.stdout);
        expect(parsed['testorg.test.ANOTHER_AWS_KEY']).toBeDefined();
        expect(parsed['testorg.test.ANOTHER_AWS_KEY'].vault).toEqual(
          'aws.config',
        );
      });

      then('stdout matches snapshot', () => {
        const parsed = JSON.parse(listResult.stdout);
        // redact timestamps for stable snapshots
        const snapped = Object.fromEntries(
          Object.entries(parsed).map(([k, v]: [string, any]) => [
            k,
            {
              ...(v as Record<string, unknown>),
              createdAt: '__TIMESTAMP__',
              updatedAt: '__TIMESTAMP__',
            },
          ]),
        );
        expect(snapped).toMatchSnapshot();
      });
    });
  });

  /**
   * [uc3] get with aws.config shows absent when not in daemon
   *
   * .note = aws.config vault cannot be checked without manifest decrypt
   * .note = profile name (exid) is stored in encrypted host manifest
   * .note = therefore aws.config keys show 'absent' until unlocked
   */
  given('[case3] repo with aws.config vault', () => {
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'with-vault-aws-iam-sso' }),
    );

    when('[t0] keyrack get --key AWS_PROFILE --json (no valid sso session)', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['keyrack', 'get', '--key', 'testorg.test.AWS_PROFILE', '--json'],
          cwd: repo.path,
          env: envIsolated(repo.path),
          logOnError: false,
        }),
      );

      then('returns absent status (aws.config cannot be checked without manifest)', () => {
        const parsed = JSON.parse(result.stdout);
        // .note = aws.config vault cannot be checked without manifest decrypt
        // .note = exid (profile name) varies and is stored in encrypted manifest
        expect(parsed.status).toEqual('absent');
      });

      then('fix mentions set', () => {
        const parsed = JSON.parse(result.stdout);
        const fix = parsed.fix?.toLowerCase() ?? '';
        // .note = since status is 'absent', fix suggests set (not unlock)
        expect(fix).toContain('set');
      });

      then('stdout matches snapshot', () => {
        const parsed = JSON.parse(result.stdout);
        expect(parsed).toMatchSnapshot();
      });
    });
  });

  /**
   * [uc4] findsert semantics with aws.config
   * set key that already has same attrs returns found
   */
  given('[case4] findsert semantics', () => {
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'with-vault-aws-iam-sso' }),
    );

    when('[t0] set key that already has same attrs', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: [
            'keyrack',
            'set',
            '--key',
            'AWS_PROFILE',
            '--env',
            'test',
            '--mech',
            'EPHEMERAL_VIA_AWS_SSO',
            '--vault',
            'aws.config',
            '--exid',
            'testorg-test',
            '--json',
          ],
          cwd: repo.path,
          env: envWithMockAws(repo.path),
        }),
      );

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('returns found host config', () => {
        const parsed = JSON.parse(result.stdout);
        const entry = Array.isArray(parsed) ? parsed[0] : parsed;
        expect(entry.slug).toEqual('testorg.test.AWS_PROFILE');
        expect(entry.mech).toEqual('EPHEMERAL_VIA_AWS_SSO');
        expect(entry.vault).toEqual('aws.config');
      });

      then('stdout matches snapshot', () => {
        const parsed = JSON.parse(result.stdout);
        const entry = Array.isArray(parsed) ? parsed[0] : parsed;
        const snapped = {
          ...entry,
          createdAt: '__TIMESTAMP__',
          updatedAt: '__TIMESTAMP__',
        };
        expect(snapped).toMatchSnapshot();
      });
    });
  });

  /**
   * [uc5] multiple envs with aws.config
   * verifies both prod and test AWS_PROFILE keys are listed
   */
  given('[case5] repo with multiple envs configured', () => {
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'with-vault-aws-iam-sso' }),
    );

    when('[t0] keyrack list --json', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['keyrack', 'list', '--json'],
          cwd: repo.path,
          env: envIsolated(repo.path),
        }),
      );

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('json contains prod AWS_PROFILE', () => {
        const parsed = JSON.parse(result.stdout);
        expect(parsed['testorg.prod.AWS_PROFILE']).toBeDefined();
        expect(parsed['testorg.prod.AWS_PROFILE'].vault).toEqual('aws.config');
      });

      then('json contains test AWS_PROFILE', () => {
        const parsed = JSON.parse(result.stdout);
        expect(parsed['testorg.test.AWS_PROFILE']).toBeDefined();
        expect(parsed['testorg.test.AWS_PROFILE'].vault).toEqual('aws.config');
      });
    });
  });

  /**
   * [uc6] mech inference from vault
   * --vault aws.config without --mech should infer EPHEMERAL_VIA_AWS_SSO
   */
  given('[case6] mech inference from aws.config vault', () => {
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'with-vault-aws-iam-sso' }),
    );

    when('[t0] keyrack set --key INFERRED_KEY --vault aws.config (no --mech)', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: [
            'keyrack',
            'set',
            '--key',
            'INFERRED_KEY',
            '--env',
            'test',
            '--vault',
            'aws.config',
            '--exid',
            'testorg-test',
            '--json',
          ],
          cwd: repo.path,
          env: envWithMockAws(repo.path),
        }),
      );

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('mech is inferred as EPHEMERAL_VIA_AWS_SSO', () => {
        const parsed = JSON.parse(result.stdout);
        const entry = Array.isArray(parsed) ? parsed[0] : parsed;
        expect(entry.mech).toEqual('EPHEMERAL_VIA_AWS_SSO');
      });

      then('vault is aws.config', () => {
        const parsed = JSON.parse(result.stdout);
        const entry = Array.isArray(parsed) ? parsed[0] : parsed;
        expect(entry.vault).toEqual('aws.config');
      });

      then('stdout matches snapshot', () => {
        const parsed = JSON.parse(result.stdout);
        const entry = Array.isArray(parsed) ? parsed[0] : parsed;
        const snapped = {
          ...entry,
          createdAt: '__TIMESTAMP__',
          updatedAt: '__TIMESTAMP__',
        };
        expect(snapped).toMatchSnapshot();
      });
    });

    when('[t1] keyrack list shows inferred mech', () => {
      // first set the key without --mech
      const setResult = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: [
            'keyrack',
            'set',
            '--key',
            'INFERRED_KEY_2',
            '--env',
            'test',
            '--vault',
            'aws.config',
            '--exid',
            'testorg-test',
            '--json',
          ],
          cwd: repo.path,
          env: envWithMockAws(repo.path),
        }),
      );

      then('set stdout matches snapshot', () => {
        const parsed = JSON.parse(setResult.stdout);
        const entry = Array.isArray(parsed) ? parsed[0] : parsed;
        const snapped = {
          ...entry,
          createdAt: '__TIMESTAMP__',
          updatedAt: '__TIMESTAMP__',
        };
        expect(snapped).toMatchSnapshot();
      });

      const listResult = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['keyrack', 'list', '--json'],
          cwd: repo.path,
          env: envIsolated(repo.path),
        }),
      );

      then('list shows EPHEMERAL_VIA_AWS_SSO mech', () => {
        const parsed = JSON.parse(listResult.stdout);
        expect(parsed['testorg.test.INFERRED_KEY_2'].mech).toEqual(
          'EPHEMERAL_VIA_AWS_SSO',
        );
      });
    });
  });

  /**
   * [uc7] profile storage with --exid
   * --exid stores profile name in vault storage for pre-configured profiles
   */
  // note: --exid roundtrip validation reworked in behavior v2026_02_16
  given('[case7] profile storage with --exid', () => {
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'with-vault-aws-iam-sso' }),
    );

    when('[t0] keyrack set with --exid stores profile name', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: [
            'keyrack',
            'set',
            '--key',
            'AWS_PROFILE_EXID',
            '--env',
            'test',
            '--vault',
            'aws.config',
            '--exid',
            'my-preconfigured-profile',
            '--json',
          ],
          cwd: repo.path,
          env: envWithMockAws(repo.path),
        }),
      );

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('set command returns configured key', () => {
        const parsed = JSON.parse(result.stdout);
        // note: set command returns slug/vault/mech, exid is in host manifest
        // exid is verified via list command in [t1]
        // note: output may be array or object depending on command path
        const entry = Array.isArray(parsed) ? parsed[0] : parsed;
        expect(entry.slug).toEqual('testorg.test.AWS_PROFILE_EXID');
        expect(entry.vault).toEqual('aws.config');
      });

      then('stdout matches snapshot', () => {
        const parsed = JSON.parse(result.stdout);
        // cast to array for consistent snapshot handling
        const entries = Array.isArray(parsed) ? parsed : [parsed];
        const snapped = entries.map((entry: Record<string, unknown>) => ({
          ...entry,
          createdAt: '__TIMESTAMP__',
          updatedAt: '__TIMESTAMP__',
        }));
        expect(snapped).toMatchSnapshot();
      });
    });

    when('[t1] keyrack list shows exid for pre-configured profile', () => {
      // first set the key with --exid
      const setResult = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: [
            'keyrack',
            'set',
            '--key',
            'AWS_PROFILE_EXID_2',
            '--env',
            'test',
            '--vault',
            'aws.config',
            '--exid',
            'another-profile',
            '--json',
          ],
          cwd: repo.path,
          env: envWithMockAws(repo.path),
        }),
      );

      then('set stdout matches snapshot', () => {
        const parsed = JSON.parse(setResult.stdout);
        const entry = Array.isArray(parsed) ? parsed[0] : parsed;
        const snapped = {
          ...entry,
          createdAt: '__TIMESTAMP__',
          updatedAt: '__TIMESTAMP__',
        };
        expect(snapped).toMatchSnapshot();
      });

      const listResult = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['keyrack', 'list', '--json'],
          cwd: repo.path,
          env: envIsolated(repo.path),
        }),
      );

      then('list shows exid for the key', () => {
        const parsed = JSON.parse(listResult.stdout);
        expect(parsed['testorg.test.AWS_PROFILE_EXID_2'].exid).toEqual(
          'another-profile',
        );
      });
    });
  });

  /**
   * [uc8] unlock command with aws.config vault
   * verifies unlock behavior when sso session is not valid
   *
   * note: aws sso requires browser auth which cannot be automated in ci.
   * this test verifies that unlock attempts validation and fails gracefully.
   */
  given('[case8] unlock a key set before keyrack recorded its sso user', () => {
    // .why = a key with no awsSsoUsername cannot be checked for the right user, so unlock
    //        refuses it with the exact re-set, before any session check or login
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'with-vault-aws-iam-sso' }),
    );

    when('[t0] keyrack unlock', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['keyrack', 'unlock', '--env', 'test'],
          cwd: repo.path,
          env: envWithMockAws(repo.path),
          logOnError: false,
        }),
      );

      then('exits with non-zero status', () => {
        expect(result.status).not.toEqual(0);
      });

      then('the key errors, and the tip names the re-set', () => {
        expect(result.stdout).toContain('testorg.test.AWS_PROFILE');
        expect(result.stdout).toContain('status: errored ✋');
        expect(result.stdout).toContain('key lacks awsSsoUsername metadata');
        expect(result.stdout).toContain(
          'rhx keyrack set --owner <owner> --env test --key AWS_PROFILE --vault aws.config',
        );
      });

      then('no sso login was started', () => {
        expect(result.stdout).not.toContain('which sso login?');
      });

      then('stdout matches snapshot', () => {
        expect(asHostSnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });
  });

  /**
   * [uc9] repo manifest auto-update on set
   * keyrack set automatically adds key to repo manifest (.agent/keyrack.yml)
   * user should never need to manually edit the manifest
   */
  given('[case9] repo manifest auto-update on set', () => {
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'with-vault-aws-iam-sso' }),
    );

    when('[t0] keyrack set adds NEW_MANIFEST_KEY', () => {
      const setResult = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: [
            'keyrack',
            'set',
            '--key',
            'NEW_MANIFEST_KEY',
            '--env',
            'test',
            '--vault',
            'aws.config',
            '--exid',
            'testorg-test',
            '--json',
          ],
          cwd: repo.path,
          env: envWithMockAws(repo.path),
        }),
      );

      then('set exits with status 0', () => {
        expect(setResult.status).toEqual(0);
      });

      then('repo manifest contains NEW_MANIFEST_KEY in env.test', async () => {
        const fs = await import('node:fs/promises');
        const manifestPath = `${repo.path}/.agent/keyrack.yml`;
        const manifest = await fs.readFile(manifestPath, 'utf-8');
        expect(manifest).toContain('NEW_MANIFEST_KEY');
        expect(manifest).toContain('env.test:');
      });

      then('repo manifest snapshot', async () => {
        const fs = await import('node:fs/promises');
        const manifestPath = `${repo.path}/.agent/keyrack.yml`;
        const manifest = await fs.readFile(manifestPath, 'utf-8');
        expect(manifest).toMatchSnapshot();
      });
    });
  });

  /**
   * [uc10] repo manifest no duplicate on re-set
   * keyrack set does not duplicate key if already in manifest
   */
  given('[case10] repo manifest no duplicate on re-set', () => {
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'with-vault-aws-iam-sso' }),
    );

    when('[t0] keyrack set for key already in manifest (AWS_PROFILE)', () => {
      const setResult = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: [
            'keyrack',
            'set',
            '--key',
            'AWS_PROFILE',
            '--env',
            'test',
            '--vault',
            'aws.config',
            '--exid',
            'testorg-test',
            '--json',
          ],
          cwd: repo.path,
          env: envWithMockAws(repo.path),
        }),
      );

      then('set exits with status 0', () => {
        expect(setResult.status).toEqual(0);
      });

      then('set stdout matches snapshot', () => {
        const parsed = JSON.parse(setResult.stdout);
        const entry = Array.isArray(parsed) ? parsed[0] : parsed;
        const snapped = {
          ...entry,
          createdAt: '__TIMESTAMP__',
          updatedAt: '__TIMESTAMP__',
        };
        expect(snapped).toMatchSnapshot();
      });

      then('repo manifest has AWS_PROFILE exactly once in env.test', async () => {
        const fs = await import('node:fs/promises');
        const manifestPath = `${repo.path}/.agent/keyrack.yml`;
        const manifest = await fs.readFile(manifestPath, 'utf-8');

        // count occurrences of AWS_PROFILE in env.test section
        // parse the yaml to check the env.test array
        const yaml = await import('yaml');
        const parsed = yaml.parse(manifest);
        const testKeys = parsed['env.test'] || [];
        const awsProfileCount = testKeys.filter(
          (k: string) => k === 'AWS_PROFILE',
        ).length;
        expect(awsProfileCount).toEqual(1);
      });

      then('repo manifest snapshot', async () => {
        const fs = await import('node:fs/promises');
        const manifestPath = `${repo.path}/.agent/keyrack.yml`;
        const manifest = await fs.readFile(manifestPath, 'utf-8');
        expect(manifest).toMatchSnapshot();
      });
    });
  });

  /**
   * [uc11] repo manifest creates env section if absent
   * keyrack set creates env.$env section when it does not exist
   */
  given('[case11] repo manifest creates env section if absent', () => {
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'with-vault-aws-iam-sso' }),
    );

    when('[t0] keyrack set for new env (prep)', () => {
      const setResult = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: [
            'keyrack',
            'set',
            '--key',
            'PREP_KEY',
            '--env',
            'prep',
            '--vault',
            'aws.config',
            '--exid',
            'testorg-prep',
            '--json',
          ],
          cwd: repo.path,
          env: envWithMockAws(repo.path),
        }),
      );

      then('set exits with status 0', () => {
        expect(setResult.status).toEqual(0);
      });

      then('set stdout matches snapshot', () => {
        const parsed = JSON.parse(setResult.stdout);
        const entry = Array.isArray(parsed) ? parsed[0] : parsed;
        const snapped = {
          ...entry,
          createdAt: '__TIMESTAMP__',
          updatedAt: '__TIMESTAMP__',
        };
        expect(snapped).toMatchSnapshot();
      });

      then('repo manifest has env.prep section', async () => {
        const fs = await import('node:fs/promises');
        const manifestPath = `${repo.path}/.agent/keyrack.yml`;
        const manifest = await fs.readFile(manifestPath, 'utf-8');
        expect(manifest).toContain('env.prep:');
      });

      then('repo manifest has PREP_KEY in env.prep', async () => {
        const fs = await import('node:fs/promises');
        const yaml = await import('yaml');
        const manifestPath = `${repo.path}/.agent/keyrack.yml`;
        const manifest = await fs.readFile(manifestPath, 'utf-8');
        const parsed = yaml.parse(manifest);
        expect(parsed['env.prep']).toContain('PREP_KEY');
      });

      then('repo manifest snapshot', async () => {
        const fs = await import('node:fs/promises');
        const manifestPath = `${repo.path}/.agent/keyrack.yml`;
        const manifest = await fs.readFile(manifestPath, 'utf-8');
        expect(manifest).toMatchSnapshot();
      });
    });
  });

  /**
   * [uc12] relock prunes keys from daemon and clears vault caches
   * keyrack relock calls vault adapter relock to clear aws sso caches
   */
  given('[case12] relock clears aws sso cache', () => {
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'with-vault-aws-iam-sso' }),
    );

    when('[t0] keyrack relock (human readable)', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['keyrack', 'relock'],
          cwd: repo.path,
          env: envIsolated(repo.path),
        }),
      );

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('output indicates relock command succeeded', () => {
        const output = result.stdout.toLowerCase();
        // human-readable output should contain relock-related text
        expect(output).toMatch(/relock|prune|relocked/i);
      });

      then('stdout matches snapshot', () => {
        expect(asHostSnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] keyrack relock --key specific slug (not in daemon)', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['keyrack', 'relock', '--key', 'testorg.test.AWS_PROFILE'],
          cwd: repo.path,
          env: envIsolated(repo.path),
        }),
      );

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('output indicates no keys to prune (key was never unlocked)', () => {
        const output = result.stdout.toLowerCase();
        // key was never unlocked, so daemon has no cached grants to prune
        expect(output).toMatch(/no keys to prune|0 keys pruned/i);
      });

      then('stdout matches snapshot', () => {
        expect(asHostSnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t2] keyrack relock --json', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['keyrack', 'relock', '--json'],
          cwd: repo.path,
          env: envIsolated(repo.path),
        }),
      );

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('output is valid json', () => {
        expect(() => JSON.parse(result.stdout)).not.toThrow();
      });

      then('json contains relocked array', () => {
        const parsed = JSON.parse(result.stdout);
        expect(parsed.relocked).toBeDefined();
        expect(Array.isArray(parsed.relocked)).toBe(true);
      });

      then('stdout matches snapshot', () => {
        const parsed = JSON.parse(result.stdout);
        expect(parsed).toMatchSnapshot();
      });
    });
  });

  /**
   * [uc13] guided setup roundtrip with mock aws CLI
   *
   * .what = full interactive wizard flow: sso domain -> account -> role -> profile name
   * .why = proves the guided setup path works end-to-end without real AWS credentials
   *
   * .note = uses pseudo-TTY via `script -qec` so process.stdin.isTTY is true
   * .note = mock aws executable on PATH returns canned responses
   * .note = pre-populated ~/.aws/config and ~/.aws/sso/cache for portal discovery
   */
  given('[case13] guided setup with mock aws CLI', () => {
    // cleanup daemon between cases
    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => {
      const r = await genTestTempRepo({ fixture: 'minimal' });

      // keyrack init (creates encrypted manifest + ssh key discovery)
      invokeRhachetCliBinary({
        args: ['keyrack', 'init'],
        cwd: r.path,
        env: { HOME: r.path },
      });

      // write repo manifest so org is known
      const agentDir = `${r.path}/.agent`;
      if (!existsSync(agentDir)) mkdirSync(agentDir, { recursive: true });
      writeFileSync(
        `${agentDir}/keyrack.yml`,
        'org: testorg\n\nenv.test:\n  - AWS_PROFILE\n',
        'utf-8',
      );

      // pre-populate ~/.aws/config with a portal entry and extant profiles
      // .note = profiles use $org.$env pattern for common prefix extraction
      const awsDir = `${r.path}/.aws`;
      mkdirSync(awsDir, { recursive: true });
      writeFileSync(
        `${awsDir}/config`,
        [
          '[sso-session testorg-sso]',
          'sso_start_url = https://d-12345abcde.awsapps.com/start',
          'sso_region = us-east-1',
          '',
          '[profile testorg.prod]',
          'sso_session = testorg-sso',
          'sso_account_id = 111111111111',
          'sso_role_name = AdminRole',
          '',
          '[profile testorg.prep]',
          'sso_session = testorg-sso',
          'sso_account_id = 222222222222',
          'sso_role_name = AdminRole',
          '',
        ].join('\n'),
        'utf-8',
      );

      // pre-populate ~/.aws/sso/cache with a mock access token
      const ssoCacheDir = `${r.path}/.aws/sso/cache`;
      mkdirSync(ssoCacheDir, { recursive: true });
      writeFileSync(
        `${ssoCacheDir}/mock-token.json`,
        JSON.stringify({
          accessToken: 'mock-access-token-for-test',
          expiresAt: '2099-01-01T00:00:00Z',
        }),
        'utf-8',
      );

      return r;
    });

    /**
     * .what = env vars for mock aws PATH override (case-local alias)
     * .why = all commands in this case need mock aws on PATH and isolated HOME
     */
    const envMockAws = () => envWithMockAws(repo.path);

    when('[t0] keyrack set --vault aws.config via guided wizard (pseudo-TTY)', () => {
      const result = useBeforeAll(async () => {
        // invoke via pseudo-TTY helper so process.stdin.isTTY is true in the child
        // helper detects "choice" prompts in stdout and sends answers on detection (not timing)
        // answers: 1 (portal), 1 (account), 1 (role), empty (accept suggested name)
        const r = spawnSync(
          'node',
          [
            PTY_WITH_ANSWERS,
            `${RHACHET_BIN} keyrack set --key AWS_PROFILE --env test --vault aws.config`,
            'choice',
            '1', '1', '1', '',
          ],
          {
            encoding: 'utf-8',
            cwd: repo.path,
            env: { ...process.env, ...envMockAws() },
            timeout: 60000,
          },
        );
        return r;
      });

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('output contains wizard prompts', () => {
        const out = result.stdout;
        expect(out).toContain('which sso domain');
        expect(out).toContain('which account');
        expect(out).toContain('which role');
        expect(out).toContain('what should we call it');
      });

      then('host manifest has entry with derived profile name as exid', () => {
        // the profile name is stored as exid in the encrypted host manifest
        // verify via list --json which reads from the host manifest
        const listResult = invokeRhachetCliBinary({
          args: ['keyrack', 'list', '--json'],
          cwd: repo.path,
          env: { HOME: repo.path, PATH: `${MOCK_AWS_CLI_DIR}:${process.env.PATH}` },
        });
        const parsed = JSON.parse(listResult.stdout);
        const entry = parsed['testorg.test.AWS_PROFILE'];
        expect(entry).toBeDefined();
        expect(entry.exid).toEqual('testorg.dev');
      });

      then('~/.aws/config has the new profile section', () => {
        const configPath = `${repo.path}/.aws/config`;
        const config = readFileSync(configPath, 'utf-8');
        expect(config).toContain('[profile testorg.dev]');
        expect(config).toContain('sso_account_id = 123456789012');
        expect(config).toContain('sso_role_name = AdministratorAccess');
      });

      then('stdout matches snapshot', () => {
        // strip ANSI escape codes and PTY control sequences for stable snapshot
        const stripped = result.stdout
          .replace(/\x1B\[[0-9;]*[A-Za-z]/g, '') // ANSI escape sequences
          .replace(/\x1B\]/g, '') // OSC sequences
          .replace(/\r/g, '') // carriage returns from PTY
          .replace(/·/g, '') // middle dots from PTY
          .replace(/[ \t]+$/gm, ''); // trim end-of-line spaces/tabs (not newlines)
        // trim PTY echo noise before tree header
        const treeStart = stripped.indexOf('\u{1F510}');
        const clean = stripped
          .slice(treeStart >= 0 ? treeStart : 0)
          .trim();
        expect(asHostSnapshotSafe(clean)).toMatchSnapshot();
      });
    });

    when('[t1] keyrack list --json after guided set', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['keyrack', 'list', '--json'],
          cwd: repo.path,
          env: envMockAws(),
        }),
      );

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('list contains AWS_PROFILE with aws.config vault', () => {
        const parsed = JSON.parse(result.stdout);
        expect(parsed['testorg.test.AWS_PROFILE']).toBeDefined();
        expect(parsed['testorg.test.AWS_PROFILE'].vault).toEqual('aws.config');
        expect(parsed['testorg.test.AWS_PROFILE'].mech).toEqual(
          'EPHEMERAL_VIA_AWS_SSO',
        );
      });

      then('stdout matches snapshot', () => {
        const parsed = JSON.parse(result.stdout);
        const snapped = Object.fromEntries(
          Object.entries(parsed).map(([k, v]) => [
            k,
            {
              ...(v as Record<string, unknown>),
              createdAt: '__TIMESTAMP__',
              updatedAt: '__TIMESTAMP__',
            },
          ]),
        );
        expect(snapped).toMatchSnapshot();
      });
    });

    when('[t2] keyrack get before unlock', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['keyrack', 'get', '--key', 'testorg.test.AWS_PROFILE', '--json'],
          cwd: repo.path,
          env: envMockAws(),
          logOnError: false,
        }),
      );

      then('status is locked (inventory records key)', () => {
        const parsed = JSON.parse(result.stdout);
        // .note = inventory is vault-agnostic source of truth
        // .note = after guided setup, inventory entry exists → status is 'locked'
        expect(parsed.status).toEqual('locked');
      });
    });

    when('[t3] keyrack unlock --env test --key AWS_PROFILE', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE'],
          cwd: repo.path,
          env: envMockAws(),
        }),
      );

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('output contains the unlocked key slug', () => {
        expect(result.stdout).toContain('testorg.test.AWS_PROFILE');
      });

      then('stdout matches snapshot', () => {
        expect(asHostSnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t4] keyrack get after unlock', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['keyrack', 'get', '--key', 'testorg.test.AWS_PROFILE', '--json'],
          cwd: repo.path,
          env: envMockAws(),
        }),
      );

      then('status is granted', () => {
        const parsed = JSON.parse(result.stdout);
        expect(parsed.status).toEqual('granted');
      });

      then('value is the profile name (not credentials json)', () => {
        // .note = vault adapter returns profile name; AWS SDK resolves creds from profile
        // .note = user sets AWS_PROFILE=$(rhx keyrack get --key AWS_PROFILE --env test)
        const parsed = JSON.parse(result.stdout);
        expect(parsed.grant.key.secret).toEqual('testorg.dev');
      });

      then('stdout matches snapshot', () => {
        const parsed = JSON.parse(result.stdout);
        expect(parsed).toMatchSnapshot();
      });
    });

    when('[t5] keyrack relock', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['keyrack', 'relock'],
          cwd: repo.path,
          env: envMockAws(),
        }),
      );

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('stdout matches snapshot', () => {
        expect(asHostSnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t6] keyrack get after relock', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['keyrack', 'get', '--key', 'testorg.test.AWS_PROFILE', '--json'],
          cwd: repo.path,
          env: envMockAws(),
          logOnError: false,
        }),
      );

      then('status is locked (inventory persists after relock)', () => {
        const parsed = JSON.parse(result.stdout);
        // .note = inventory is vault-agnostic source of truth
        // .note = inventory entry persists after relock → status is 'locked'
        expect(parsed.status).toEqual('locked');
      });
    });
  });

  given('[case14] unlock WITHOUT identity collision (valid session)', () => {
    // .what = unlock when SSO session is valid for the requested profile
    // .why = verify smooth flow without forced re-auth when identity matches

    // cleanup daemon between cases
    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => {
      const r = await genTestTempRepo({ fixture: 'minimal' });

      // keyrack init
      invokeRhachetCliBinary({
        args: ['keyrack', 'init'],
        cwd: r.path,
        env: { HOME: r.path },
      });

      // write repo manifest
      const agentDir = `${r.path}/.agent`;
      if (!existsSync(agentDir)) mkdirSync(agentDir, { recursive: true });
      writeFileSync(
        `${agentDir}/keyrack.yml`,
        'org: testorg\n\nenv.test:\n  - AWS_PROFILE\n',
        'utf-8',
      );

      // pre-populate ~/.aws/config with profile
      const awsDir = `${r.path}/.aws`;
      mkdirSync(awsDir, { recursive: true });
      writeFileSync(
        `${awsDir}/config`,
        [
          '[profile testorg.dev]',
          'sso_session = testorg-sso',
          'sso_account_id = 123456789012',
          'sso_role_name = AdministratorAccess',
          '',
          '[sso-session testorg-sso]',
          'sso_start_url = https://d-12345abcde.awsapps.com/start',
          'sso_region = us-east-1',
          '',
        ].join('\n'),
        'utf-8',
      );

      // pre-create host manifest entry
      invokeRhachetCliBinary({
        args: [
          'keyrack',
          'set',
          '--key',
          'AWS_PROFILE',
          '--env',
          'test',
          '--vault',
          'aws.config',
          '--exid',
          'testorg.dev',
        ],
        cwd: r.path,
        env: {
          ...envWithMockAws(r.path),
          MOCK_AWS_IDENTITY: 'alice', // populate meta.awsSsoUsername
        },
      });

      return r;
    });

    when('[t0] keyrack unlock with valid SSO session (alice)', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE'],
          cwd: repo.path,
          env: {
            ...envWithMockAws(repo.path),
            MOCK_AWS_IDENTITY: 'alice', // valid session for alice
          },
        }),
      );

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('output shows unlock without collision clear', () => {
        // should NOT contain ✗ (collision) in "with sso prior?" section
        // should show ✓ and proceed directly to unlock
        expect(result.stdout).toContain('testorg.test.AWS_PROFILE');
        expect(result.stdout).not.toContain('✗');
      });

      then('stdout matches snapshot', () => {
        expect(asHostSnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case15] unlock WITH identity collision (wrong user cached)', () => {
    // .what = unlock when cached SSO session belongs to different user
    // .why = verify collision detection clears cache and prompts re-auth

    // cleanup daemon between cases
    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => {
      const r = await genTestTempRepo({ fixture: 'minimal' });

      // keyrack init
      invokeRhachetCliBinary({
        args: ['keyrack', 'init'],
        cwd: r.path,
        env: { HOME: r.path },
      });

      // write repo manifest
      const agentDir = `${r.path}/.agent`;
      if (!existsSync(agentDir)) mkdirSync(agentDir, { recursive: true });
      writeFileSync(
        `${agentDir}/keyrack.yml`,
        'org: testorg\n\nenv.test:\n  - AWS_PROFILE\n',
        'utf-8',
      );

      // pre-populate ~/.aws/config with profile
      const awsDir = `${r.path}/.aws`;
      mkdirSync(awsDir, { recursive: true });
      writeFileSync(
        `${awsDir}/config`,
        [
          '[profile testorg.dev]',
          'sso_session = testorg-sso',
          'sso_account_id = 123456789012',
          'sso_role_name = AdministratorAccess',
          '',
          '[sso-session testorg-sso]',
          'sso_start_url = https://d-12345abcde.awsapps.com/start',
          'sso_region = us-east-1',
          '',
        ].join('\n'),
        'utf-8',
      );

      // pre-populate ~/.aws/sso/cache with bob's session (wrong user)
      const ssoCacheDir = `${r.path}/.aws/sso/cache`;
      mkdirSync(ssoCacheDir, { recursive: true });
      writeFileSync(
        `${ssoCacheDir}/bob-session.json`,
        JSON.stringify({
          startUrl: 'https://d-12345abcde.awsapps.com/start',
          region: 'us-east-1',
          accessToken: 'bobs-access-token',
          expiresAt: '2099-01-01T00:00:00Z',
        }),
        'utf-8',
      );

      // pre-create host manifest entry
      invokeRhachetCliBinary({
        args: [
          'keyrack',
          'set',
          '--key',
          'AWS_PROFILE',
          '--env',
          'test',
          '--vault',
          'aws.config',
          '--exid',
          'testorg.dev',
        ],
        cwd: r.path,
        env: {
          ...envWithMockAws(r.path),
          MOCK_AWS_IDENTITY: 'alice', // populate meta.awsSsoUsername with alice
        },
      });

      return r;
    });

    when('[t0] keyrack unlock with wrong user cached (bob, need alice)', () => {
      const result = useBeforeAll(async () => {
        // state file for mock to track re-auth transition
        const stateFile = `${repo.path}/.mock-aws-state`;
        return invokeRhachetCliBinary({
          args: ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE'],
          cwd: repo.path,
          env: {
            ...envWithMockAws(repo.path),
            MOCK_AWS_IDENTITY_BEFORE: 'bob', // initial: bob cached
            MOCK_AWS_IDENTITY_AFTER: 'alice', // after re-auth: alice
            MOCK_AWS_STATE_FILE: stateFile,
          },
        });
      });

      then('exits with status 0 (re-auth succeeds)', () => {
        expect(result.status).toEqual(0);
      });

      then('output renders the cross-username recovery tree (vision)', () => {
        // .note = recovery is a live interactive event, so it surfaces in the CLI
        //         even though per-key unlock runs silent for the routine reuse path
        // .note = the full coherent tree (header + mismatch + closer) must show —
        //         not orphaned recovery fragments
        expect(result.stdout).toContain('with sso prior?');
        expect(result.stdout).toContain('session user mismatch');
        expect(result.stdout).toContain('expected: alice@acme.com');
        expect(result.stdout).toContain('observed: bob@acme.com');
        expect(result.stdout).toContain('authenticated as alice@acme.com');
      });

      then('cache file was deleted', () => {
        const ssoCacheDir = `${repo.path}/.aws/sso/cache`;
        const files = existsSync(ssoCacheDir) ? readdirSync(ssoCacheDir) : [];
        // bob's session should be cleared
        expect(files).not.toContain('bob-session.json');
      });

      then('stdout matches snapshot', () => {
        expect(asHostSnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case16] set key WITHOUT identity collision (no prior session)', () => {
    // .what = guided setup when no prior SSO session exists
    // .why = verify pre-logout step shows "clear" even with no session (defensive)

    // cleanup daemon between cases
    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => {
      const r = await genTestTempRepo({ fixture: 'minimal' });

      // keyrack init
      invokeRhachetCliBinary({
        args: ['keyrack', 'init'],
        cwd: r.path,
        env: { HOME: r.path },
      });

      // write repo manifest
      const agentDir = `${r.path}/.agent`;
      if (!existsSync(agentDir)) mkdirSync(agentDir, { recursive: true });
      writeFileSync(
        `${agentDir}/keyrack.yml`,
        'org: testorg\n\nenv.test:\n  - AWS_PROFILE\n',
        'utf-8',
      );

      // pre-populate ~/.aws/config with sso-session and extant profiles
      // .note = profiles use $org.$env pattern for common prefix extraction
      const awsDir = `${r.path}/.aws`;
      mkdirSync(awsDir, { recursive: true });
      writeFileSync(
        `${awsDir}/config`,
        [
          '[sso-session testorg-sso]',
          'sso_start_url = https://d-12345abcde.awsapps.com/start',
          'sso_region = us-east-1',
          '',
          '[profile testorg.prod]',
          'sso_session = testorg-sso',
          'sso_account_id = 111111111111',
          'sso_role_name = AdminRole',
          '',
          '[profile testorg.prep]',
          'sso_session = testorg-sso',
          'sso_account_id = 222222222222',
          'sso_role_name = AdminRole',
          '',
        ].join('\n'),
        'utf-8',
      );

      // pre-populate mock token (simulates what aws sso login creates)
      // .note = NO startUrl field so pre-logout won't clear it
      // .note = this simulates the cache that exists AFTER successful login
      const ssoCacheDir = `${r.path}/.aws/sso/cache`;
      mkdirSync(ssoCacheDir, { recursive: true });
      writeFileSync(
        `${ssoCacheDir}/mock-token.json`,
        JSON.stringify({
          accessToken: 'mock-access-token-for-test',
          expiresAt: '2099-01-01T00:00:00Z',
        }),
        'utf-8',
      );

      return r;
    });

    when('[t0] keyrack set --vault aws.config via guided wizard (no prior session)', () => {
      const result = useBeforeAll(async () => {
        // invoke via pseudo-TTY helper
        const r = spawnSync(
          'node',
          [
            PTY_WITH_ANSWERS,
            `${RHACHET_BIN} keyrack set --key AWS_PROFILE --env test --vault aws.config`,
            'choice',
            '1', '1', '1', '',
          ],
          {
            encoding: 'utf-8',
            cwd: repo.path,
            env: {
              ...process.env,
              ...envWithMockAws(repo.path),
              MOCK_AWS_IDENTITY: 'alice', // valid session
            },
            timeout: 60000,
          },
        );
        return r;
      });

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('output contains pre-logout step with clear (no collision)', () => {
        const out = result.stdout;
        // pre-logout step shows as "with sso prior?" with clear
        expect(out).toContain('which sso domain');
        expect(out).toMatch(/sso prior|prior.*clear/i);
      });

      then('stdout matches snapshot', () => {
        const stripped = result.stdout
          .replace(/\x1B\[[0-9;]*[A-Za-z]/g, '')
          .replace(/\x1B\]/g, '')
          .replace(/\r/g, '')
          .replace(/·/g, '')
          .replace(/[ \t]+$/gm, '');  // only strip spaces/tabs, not newlines
        const treeStart = stripped.indexOf('\u{1F510}');
        const clean = stripped
          .slice(treeStart >= 0 ? treeStart : 0)
          .trim();
        expect(asHostSnapshotSafe(clean)).toMatchSnapshot();
      });
    });
  });

  given('[case17] set key WITH identity collision (different user cached)', () => {
    // .what = guided setup when different user SSO session is cached
    // .why = verify pre-logout clears conflict session before browser auth

    // cleanup daemon between cases
    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => {
      const r = await genTestTempRepo({ fixture: 'minimal' });

      // keyrack init
      invokeRhachetCliBinary({
        args: ['keyrack', 'init'],
        cwd: r.path,
        env: { HOME: r.path },
      });

      // write repo manifest
      const agentDir = `${r.path}/.agent`;
      if (!existsSync(agentDir)) mkdirSync(agentDir, { recursive: true });
      writeFileSync(
        `${agentDir}/keyrack.yml`,
        'org: testorg\n\nenv.test:\n  - AWS_PROFILE\n',
        'utf-8',
      );

      // pre-populate ~/.aws/config with sso-session and extant profiles
      // .note = profiles use $org.$env pattern for common prefix extraction
      const awsDir = `${r.path}/.aws`;
      mkdirSync(awsDir, { recursive: true });
      writeFileSync(
        `${awsDir}/config`,
        [
          '[sso-session testorg-sso]',
          'sso_start_url = https://d-12345abcde.awsapps.com/start',
          'sso_region = us-east-1',
          '',
          '[profile testorg.prod]',
          'sso_session = testorg-sso',
          'sso_account_id = 111111111111',
          'sso_role_name = AdminRole',
          '',
          '[profile testorg.prep]',
          'sso_session = testorg-sso',
          'sso_account_id = 222222222222',
          'sso_role_name = AdminRole',
          '',
        ].join('\n'),
        'utf-8',
      );

      // pre-populate SSO cache with bob session (will be cleared by pre-logout)
      const ssoCacheDir = `${r.path}/.aws/sso/cache`;
      mkdirSync(ssoCacheDir, { recursive: true });
      writeFileSync(
        `${ssoCacheDir}/bob-wrong-user.json`,
        JSON.stringify({
          startUrl: 'https://d-12345abcde.awsapps.com/start',
          region: 'us-east-1',
          accessToken: 'bobs-access-token-will-be-cleared',
          expiresAt: '2099-01-01T00:00:00Z',
        }),
        'utf-8',
      );

      // also add mock token (simulates what aws sso login creates AFTER clear)
      // .note = NO startUrl field so pre-logout won't clear it
      // .note = this is what remains after bob's session is cleared and alice logs in
      writeFileSync(
        `${ssoCacheDir}/mock-token.json`,
        JSON.stringify({
          accessToken: 'mock-access-token-for-test',
          expiresAt: '2099-01-01T00:00:00Z',
        }),
        'utf-8',
      );

      return r;
    });

    when('[t0] keyrack set --vault aws.config via guided wizard (bob cached, alice auth)', () => {
      const result = useBeforeAll(async () => {
        // invoke via pseudo-TTY helper
        const r = spawnSync(
          'node',
          [
            PTY_WITH_ANSWERS,
            `${RHACHET_BIN} keyrack set --key AWS_PROFILE --env test --vault aws.config`,
            'choice',
            '1', '1', '1', '',
          ],
          {
            encoding: 'utf-8',
            cwd: repo.path,
            env: {
              ...process.env,
              ...envWithMockAws(repo.path),
              MOCK_AWS_IDENTITY: 'alice', // alice authenticates after cache clear
            },
            timeout: 60000,
          },
        );
        return r;
      });

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('output contains pre-logout step (cache cleared before auth)', () => {
        const out = result.stdout;
        // pre-logout step clears bob session before browser auth
        expect(out).toContain('which sso domain');
        expect(out).toMatch(/sso prior|prior.*clear/i);
      });

      then('bob session was cleared from cache', () => {
        const ssoCacheDir = `${repo.path}/.aws/sso/cache`;
        const files = existsSync(ssoCacheDir) ? readdirSync(ssoCacheDir) : [];
        // bob session file should be gone (cleared by pre-logout)
        expect(files).not.toContain('bob-wrong-user.json');
      });

      then('stdout matches snapshot', () => {
        const stripped = result.stdout
          .replace(/\x1B\[[0-9;]*[A-Za-z]/g, '')
          .replace(/\x1B\]/g, '')
          .replace(/\r/g, '')
          .replace(/·/g, '')
          .replace(/[ \t]+$/gm, ''); // trim end-of-line spaces/tabs (not newlines)
        const treeStart = stripped.indexOf('\u{1F510}');
        const clean = stripped
          .slice(treeStart >= 0 ? treeStart : 0)
          .trim();
        expect(asHostSnapshotSafe(clean)).toMatchSnapshot();
      });
    });
  });

  given('[case18] unlock mode 1: invalid session recovers to correct user', () => {
    // .what = unlock when the post-login session is invalid (mode 1), then a
    //         single re-login recovers to the correct user
    // .why = prove the CLI surfaces the "clear, no prior session" → authenticated
    //        recovery tree even though per-key unlock runs silent

    // cleanup daemon between cases
    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => {
      const r = await genTestTempRepo({ fixture: 'minimal' });

      invokeRhachetCliBinary({
        args: ['keyrack', 'init'],
        cwd: r.path,
        env: { HOME: r.path },
      });

      const agentDir = `${r.path}/.agent`;
      if (!existsSync(agentDir)) mkdirSync(agentDir, { recursive: true });
      writeFileSync(
        `${agentDir}/keyrack.yml`,
        'org: testorg\n\nenv.test:\n  - AWS_PROFILE\n',
        'utf-8',
      );

      const awsDir = `${r.path}/.aws`;
      mkdirSync(awsDir, { recursive: true });
      writeFileSync(
        `${awsDir}/config`,
        [
          '[profile testorg.dev]',
          'sso_session = testorg-sso',
          'sso_account_id = 123456789012',
          'sso_role_name = AdministratorAccess',
          '',
          '[sso-session testorg-sso]',
          'sso_start_url = https://d-12345abcde.awsapps.com/start',
          'sso_region = us-east-1',
          '',
        ].join('\n'),
        'utf-8',
      );

      // pre-create host manifest entry (captures meta.awsSsoUsername = alice)
      invokeRhachetCliBinary({
        args: [
          'keyrack', 'set', '--key', 'AWS_PROFILE', '--env', 'test',
          '--vault', 'aws.config', '--exid', 'testorg.dev',
        ],
        cwd: r.path,
        env: {
          ...envWithMockAws(r.path),
          MOCK_AWS_IDENTITY: 'alice',
        },
      });

      return r;
    });

    when('[t0] keyrack unlock with invalid session that recovers to alice', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE'],
          cwd: repo.path,
          env: {
            ...envWithMockAws(repo.path),
            // sts@login0 invalid → login → sts@login1 alice
            MOCK_AWS_IDENTITY_STAGES: 'invalid,alice',
            MOCK_AWS_STATE_FILE: `${repo.path}/.mock-aws-stages`,
          },
        }),
      );

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('output renders the no-prior-session recovery tree', () => {
        expect(result.stdout).toContain('with sso prior?');
        expect(result.stdout).toContain('clear, no prior session');
        expect(result.stdout).toContain('authenticated as alice@acme.com');
      });

      then('stdout matches snapshot', () => {
        expect(asHostSnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case19] unlock mode 2 deep: wrong user persists, then recovers', () => {
    // .what = unlock when the browser re-auths as the wrong user AGAIN after the
    //         first login, which forces a second logout+retry inside recovery (mode 2 deep)
    // .why = prove the full vision tree — with the "wrong user, logout browser
    //        session" recovery loop line — surfaces in the CLI

    // cleanup daemon between cases
    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => {
      const r = await genTestTempRepo({ fixture: 'minimal' });

      invokeRhachetCliBinary({
        args: ['keyrack', 'init'],
        cwd: r.path,
        env: { HOME: r.path },
      });

      const agentDir = `${r.path}/.agent`;
      if (!existsSync(agentDir)) mkdirSync(agentDir, { recursive: true });
      writeFileSync(
        `${agentDir}/keyrack.yml`,
        'org: testorg\n\nenv.test:\n  - AWS_PROFILE\n',
        'utf-8',
      );

      const awsDir = `${r.path}/.aws`;
      mkdirSync(awsDir, { recursive: true });
      writeFileSync(
        `${awsDir}/config`,
        [
          '[profile testorg.dev]',
          'sso_session = testorg-sso',
          'sso_account_id = 123456789012',
          'sso_role_name = AdministratorAccess',
          '',
          '[sso-session testorg-sso]',
          'sso_start_url = https://d-12345abcde.awsapps.com/start',
          'sso_region = us-east-1',
          '',
        ].join('\n'),
        'utf-8',
      );

      // pre-create host manifest entry (captures meta.awsSsoUsername = alice)
      invokeRhachetCliBinary({
        args: [
          'keyrack', 'set', '--key', 'AWS_PROFILE', '--env', 'test',
          '--vault', 'aws.config', '--exid', 'testorg.dev',
        ],
        cwd: r.path,
        env: {
          ...envWithMockAws(r.path),
          MOCK_AWS_IDENTITY: 'alice',
        },
      });

      return r;
    });

    when('[t0] keyrack unlock where re-auth stays wrong once, then recovers', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE'],
          cwd: repo.path,
          env: {
            ...envWithMockAws(repo.path),
            // sts@login0 bob (mismatch) → login → sts@login1 bob (still wrong)
            // → recovery logout+login → sts@login2 alice (recovered)
            MOCK_AWS_IDENTITY_STAGES: 'bob,bob,alice',
            MOCK_AWS_STATE_FILE: `${repo.path}/.mock-aws-stages`,
          },
        }),
      );

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('output renders the full deep-recovery tree with the wrong-user loop', () => {
        expect(result.stdout).toContain('with sso prior?');
        expect(result.stdout).toContain('session user mismatch');
        expect(result.stdout).toContain('wrong user, logout sso session');
        expect(result.stdout).toContain('logged out, retry login');
        expect(result.stdout).toContain('authenticated as alice@acme.com');
      });

      then('stdout matches snapshot', () => {
        expect(asHostSnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case20] unlock on a headless box with no live reader: detach, then re-run', () => {
    // .what = a robot (no tty) unlocks while the human has not yet approved the code
    // .why = prove the F9 two-run path at the contract: the first run prints the code and
    //        exits 2 with the exact re-run; once approved, the re-run completes

    // cleanup daemon between cases
    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => genRepoWithSsoKey());

    // sts@login0 invalid → login (held open) → sts@login1 alice, once the hold ends
    const envUnlock = () => ({
      ...envWithMockAws(repo.path),
      MOCK_AWS_IDENTITY_STAGES: 'invalid,alice',
      MOCK_AWS_STATE_FILE: `${repo.path}/.mock-aws-stages`,
      MOCK_AWS_SSO_LOGIN_HOLD_SECONDS: '3',
    });

    const resultFirst = useBeforeAll(async () =>
      invokeRhachetCliBinary({
        args: ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE'],
        cwd: repo.path,
        env: envUnlock(),
      }),
    );

    when('[t0] keyrack unlock before the code is approved', () => {
      const result = resultFirst;

      then('exits with status 2', () => {
        expect(result.status).toEqual(2);
      });

      then('output prints the code and the exact re-run', () => {
        expect(result.stdout).toContain('MOCK-CODE');
        expect(result.stdout).toContain('not yet approved');
        expect(result.stdout).toContain(
          'next: once approved, run `rhx keyrack unlock --env test --key AWS_PROFILE` again',
        );
      });

      then('stdout matches snapshot', () => {
        expect(asHostSnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] keyrack unlock again, after the code is approved', () => {
      const result = useBeforeAll(async () => {
        // the held login completes in the background while no keyrack process waits;
        // the mock marks the state file once it has, so poll that mark, bounded
        const stateFile = `${repo.path}/.mock-aws-stages`;
        const deadlineMs = Date.now() + 20_000;
        while (
          !(existsSync(stateFile) && readFileSync(stateFile, 'utf-8').length > 0)
        ) {
          if (Date.now() > deadlineMs)
            throw new MalfunctionError('the held mock login never completed', {
              stateFile,
            });
          await new Promise((done) => setTimeout(done, 100));
        }

        // re-run the literal hint the first run printed, as a robot would paste it
        const [, rerun] =
          resultFirst.stdout.match(/next: once approved, run `([^`]+)` again/) ??
          [];
        if (!rerun)
          throw new MalfunctionError('the first run printed no re-run hint', {
            stdout: resultFirst.stdout,
          });
        // drop only the `rhx` bin; the rest is the argv the cli receives
        const [, ...args] = rerun.split(' ');
        return invokeRhachetCliBinary({
          args,
          cwd: repo.path,
          env: envUnlock(),
        });
      });

      then('the re-run hint named the one key', () => {
        expect(resultFirst.stdout).toContain(
          'run `rhx keyrack unlock --env test --key AWS_PROFILE` again',
        );
      });

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('output reuses the approved session, with no second code', () => {
        expect(result.stdout).toContain('testorg.test.AWS_PROFILE');
        expect(result.stdout).not.toContain('MOCK-CODE');
      });

      then('stdout matches snapshot', () => {
        expect(asHostSnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });
  });
  given('[case21] unlock on a box where a browser can open', () => {
    // .what = a local desktop session: no ssh, a display, and a browser launcher
    // .why = prove the flow choice at the contract: a box that can open a browser keeps the
    //        cli's default browser flow (pkce), and never asks for a device code
    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => genRepoWithSsoKey());

    const result = useBeforeAll(async () =>
      invokeRhachetCliBinary({
        args: ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE'],
        cwd: repo.path,
        env: {
          ...envWithMockAws(repo.path),
          SSH_CONNECTION: undefined,
          SSH_TTY: undefined,
          DISPLAY: ':99',
          BROWSER: 'true',
          MOCK_AWS_IDENTITY_STAGES: 'invalid,alice',
          MOCK_AWS_STATE_FILE: `${repo.path}/.mock-aws-stages`,
          MOCK_AWS_ARGS_FILE: `${repo.path}/.mock-aws-args`,
          MOCK_AWS_SSO_LOGIN_HOLD_SECONDS: '3',
        },
      }),
    );

    when('[t0] keyrack unlock, before the browser approval lands', () => {
      then('exits with status 2, since no live reader waits on a browser either', () => {
        expect(result.status).toEqual(2);
      });

      then('the aws cli was asked for the browser flow, not a device code', () => {
        const argv = readFileSync(`${repo.path}/.mock-aws-args`, 'utf-8');
        expect(argv).toContain('sso login --profile testorg.dev');
        expect(argv).not.toContain('--use-device-code');
      });

      then('output shows the authorize url, and no code', () => {
        expect(result.stdout).toContain('https://oidc.us-east-1.amazonaws.com/authorize');
        expect(result.stdout).not.toContain('MOCK-CODE');
      });

      then('stdout matches snapshot', () => {
        expect(asHostSnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case22] get --unlock --value on a headless box with no live reader', () => {
    // .what = a robot parses `keyrack get --value` while the sso session is cold
    // .why = prove the payload stdout carries the grant alone: the login tree and its code go to
    //        stderr, where a human still sees them, and the exit is 2 with no value to mistake
    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => genRepoWithSsoKey());

    const result = useBeforeAll(async () =>
      invokeRhachetCliBinary({
        args: [
          'keyrack', 'get', '--key', 'AWS_PROFILE', '--env', 'test',
          '--unlock', '--value',
        ],
        cwd: repo.path,
        env: {
          ...envWithMockAws(repo.path),
          MOCK_AWS_IDENTITY_STAGES: 'invalid,alice',
          MOCK_AWS_STATE_FILE: `${repo.path}/.mock-aws-stages`,
          MOCK_AWS_SSO_LOGIN_HOLD_SECONDS: '3',
        },
      }),
    );

    when('[t0] keyrack get before the code is approved', () => {
      then('exits with status 2', () => {
        expect(result.status).toEqual(2);
      });

      then('stdout holds no login tree and no code', () => {
        expect(result.stdout).not.toContain('MOCK-CODE');
        expect(result.stdout).not.toContain('keyrack unlock');
      });

      then('stderr holds the code and the re-run of the get, for the human', () => {
        expect(result.stderr).toContain('MOCK-CODE');
        expect(result.stderr).toContain(
          'run `rhx keyrack get --key AWS_PROFILE --env test --unlock --output value` again',
        );
      });

      then('the re-run never names a plain unlock, which would print no value', () => {
        expect(result.stderr).not.toContain('rhx keyrack unlock');
      });

      then('stderr matches snapshot', () => {
        expect(asHostSnapshotSafe(result.stderr)).toMatchSnapshot();
      });
    });
  });

  given('[case27] unlock --json on a headless box with no live reader', () => {
    // .what = a robot parses `keyrack unlock --json` while the sso session is cold
    // .why = prove the json stdout is the payload alone: the login tree and its code go to
    //        stderr, and the errored row carries the re-run of the robot's own json ask
    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => genRepoWithSsoKey());

    const result = useBeforeAll(async () =>
      invokeRhachetCliBinary({
        args: ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE', '--json'],
        cwd: repo.path,
        env: {
          ...envWithMockAws(repo.path),
          MOCK_AWS_IDENTITY_STAGES: 'invalid,alice',
          MOCK_AWS_STATE_FILE: `${repo.path}/.mock-aws-stages`,
          MOCK_AWS_SSO_LOGIN_HOLD_SECONDS: '3',
        },
      }),
    );

    when('[t0] keyrack unlock before the code is approved', () => {
      then('exits with status 2', () => {
        expect(result.status).toEqual(2);
      });

      then('stdout parses as json, with the key as an errored row', () => {
        const payload = JSON.parse(result.stdout);
        expect(payload.unlocked).toEqual([]);
        expect(payload.omitted).toHaveLength(1);
        expect(payload.omitted[0].slug).toEqual('testorg.test.AWS_PROFILE');
        expect(payload.omitted[0].reason).toEqual('errored');
      });

      then('the errored row carries why, and the re-run of the json ask', () => {
        const row = JSON.stringify(JSON.parse(result.stdout).omitted[0]);
        expect(row).toContain('sso login awaits approval');
        expect(row).toContain(
          'once approved, run: rhx keyrack unlock --env test --key AWS_PROFILE --json',
        );
      });

      then('stdout holds no login tree and no code', () => {
        expect(result.stdout).not.toContain('MOCK-CODE');
        expect(result.stdout).not.toContain('which sso login?');
      });

      then('stderr holds the code and the re-run, for the human', () => {
        expect(result.stderr).toContain('MOCK-CODE');
        expect(result.stderr).toContain(
          'run `rhx keyrack unlock --env test --key AWS_PROFILE --json` again',
        );
      });

      then('stderr matches snapshot', () => {
        expect(asHostSnapshotSafe(result.stderr)).toMatchSnapshot();
      });
    });
  });
  given('[case23] unlock with an aws cli older than the device-code flag', () => {
    // .why = the fix is an upgrade, so the error must say so, never report a generic login fault
    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => genRepoWithSsoKey());

    const result = useBeforeAll(async () =>
      invokeRhachetCliBinary({
        args: ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE'],
        cwd: repo.path,
        env: {
          ...envWithMockAws(repo.path),
          MOCK_AWS_IDENTITY_STAGES: 'invalid,alice',
          MOCK_AWS_STATE_FILE: `${repo.path}/.mock-aws-stages`,
          MOCK_AWS_SSO_LOGIN_OLD_CLI: '1',
        },
      }),
    );

    when('[t0] keyrack unlock', () => {
      then('exits with status 2, a caller-fixable cause', () => {
        expect(result.status).toEqual(2);
      });

      then('output names the upgrade', () => {
        const output = result.stdout + result.stderr;
        expect(output).toContain('aws cli is too old for a device-code login');
        expect(output).toContain('upgrade the aws cli to v2.22 or later');
      });

      then('stdout matches snapshot', () => {
        expect(asHostSnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });
  });

  /**
   * .what = a repo whose ~/.aws/config already holds the profile the wizard will suggest, with the
   *         very portal, account, and role the wizard's first choices pick
   * .why = drives guided set into its equivalent-profile arm, where it relogs in under the real
   *        profile name rather than rewrite the config
   */
  const genRepoWithEquivalentProfile = async () => {
    const r = await genTestTempRepo({ fixture: 'minimal' });
    invokeRhachetCliBinary({
      args: ['keyrack', 'init'],
      cwd: r.path,
      env: { HOME: r.path },
    });
    mkdirSync(`${r.path}/.agent`, { recursive: true });
    writeFileSync(
      `${r.path}/.agent/keyrack.yml`,
      'org: testorg\n\nenv.test:\n  - AWS_PROFILE\n',
      'utf-8',
    );
    mkdirSync(`${r.path}/.aws/sso/cache`, { recursive: true });
    writeFileSync(
      `${r.path}/.aws/config`,
      [
        '[sso-session testorg-sso]',
        'sso_start_url = https://d-12345abcde.awsapps.com/start',
        'sso_region = us-east-1',
        '',
        '[profile testorg.dev]',
        'sso_session = testorg-sso',
        'sso_account_id = 123456789012',
        'sso_role_name = AdministratorAccess',
        '',
      ].join('\n'),
      'utf-8',
    );
    writeFileSync(
      `${r.path}/.aws/sso/cache/mock-token.json`,
      JSON.stringify({
        accessToken: 'mock-access-token-for-test',
        expiresAt: '2099-01-01T00:00:00Z',
      }),
      'utf-8',
    );
    return r;
  };

  /**
   * .what = run guided set over a pseudo-tty, with the wizard's default answers
   * .why = answers: 1 (portal), 1 (account), 1 (role), empty (accept the suggested testorg.dev)
   */
  const invokeGuidedSet = (input: {
    repoPath: string;
    env: Record<string, string | undefined>;
  }) =>
    spawnSync(
      'node',
      [
        PTY_WITH_ANSWERS,
        `${RHACHET_BIN} keyrack set --key AWS_PROFILE --env test --vault aws.config`,
        'choice',
        '1', '1', '1', '',
      ],
      {
        encoding: 'utf-8',
        cwd: input.repoPath,
        env: { ...process.env, ...input.env },
        timeout: 60000,
      },
    );

  given('[case24] guided set onto an equivalent extant profile, whose relogin succeeds', () => {
    // .why = the equivalent-profile arm relogs in under the real profile name (vision case5 [t2])
    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => genRepoWithEquivalentProfile());
    const result = useBeforeAll(async () =>
      invokeGuidedSet({
        repoPath: repo.path,
        env: {
          ...envWithMockAws(repo.path),
          MOCK_AWS_ARGS_FILE: `${repo.path}/.mock-aws-args`,
        },
      }),
    );

    when('[t0] keyrack set --vault aws.config via the guided wizard', () => {
      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('the config is kept, not rewritten', () => {
        expect(result.stdout).toContain('✓ profile already in ~/.aws/config');
        expect(result.stdout).not.toContain('written to ~/.aws/config');
      });

      then('a second login runs, under the real profile name', () => {
        expect(result.stdout).toContain(
          'which sso login? a second one, for this profile',
        );
        const argv = readFileSync(`${repo.path}/.mock-aws-args`, 'utf-8');
        expect(argv).toContain('sso login --profile testorg.dev');
      });

      then('stdout matches snapshot', () => {
        expect(asPtySnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case25] guided set onto an equivalent extant profile, whose relogin fails', () => {
    // .why = the relogin once ran fire-and-forget and dropped its failure; it must now surface
    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => genRepoWithEquivalentProfile());
    const result = useBeforeAll(async () =>
      invokeGuidedSet({
        repoPath: repo.path,
        env: {
          ...envWithMockAws(repo.path),
          MOCK_AWS_SSO_LOGIN_FAIL_PROFILE: 'testorg.dev',
        },
      }),
    );

    when('[t0] keyrack set --vault aws.config via the guided wizard', () => {
      then('exits non-zero: the failed login is not swallowed', () => {
        expect(result.status).not.toEqual(0);
      });

      then('the set does not claim success', () => {
        expect(result.stdout).not.toContain('✓ profile already in ~/.aws/config');
      });

      then('the failure names the aws sso login', () => {
        expect(result.stdout + result.stderr).toContain('aws sso login');
      });

      then('stdout matches snapshot', () => {
        expect(asPtySnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case26] a headless box with no live reader, whose first approval is as the wrong user', () => {
    // .what = vision case=6: a robot relays a code, the human approves as the wrong sso user,
    //         the robot re-runs, keyrack sees the wrong user, clears that domain, and asks for
    //         a second code named for the right user; a third run completes
    // .why = the densest walk in the grid: every re-run is a separate process with no tty, so
    //        the wrong-user check and the second code must happen on the re-run, never in a loop
    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => genRepoWithSsoKey());

    // sts@login0 invalid → login 1 approved as bob → sts@login1 bob → login 2 → sts@login2 alice
    const stateFile = () => `${repo.path}/.mock-aws-stages`;
    const envUnlock = () => ({
      ...envWithMockAws(repo.path),
      MOCK_AWS_IDENTITY_STAGES: 'invalid,bob,alice',
      MOCK_AWS_STATE_FILE: stateFile(),
      MOCK_AWS_SSO_LOGIN_HOLD_SECONDS: '3',
    });

    // the sso cache entry for the key's portal, which a wrong-user re-run must clear
    const ssoCacheFile = () => `${repo.path}/.aws/sso/cache/wrong-user.json`;

    /**
     * .what = wait, bounded, until the fake cli has completed `count` held logins
     * .why = a detached login completes in the background after the keyrack process exits;
     *        the next run must start only once the human's approval has landed
     */
    const awaitMockLogins = async (input: { count: number }) => {
      const deadlineMs = Date.now() + 20_000;
      while (
        !(
          existsSync(stateFile()) &&
          readFileSync(stateFile(), 'utf-8').length >= input.count
        )
      ) {
        if (Date.now() > deadlineMs)
          throw new MalfunctionError('the held mock login never completed', {
            stateFile: stateFile(),
            count: input.count,
          });
        await new Promise((done) => setTimeout(done, 100));
      }
    };

    /**
     * .what = run the literal re-run a prior run printed, as a robot would paste it
     * .why = proves the hint itself is the command that finishes the journey
     */
    const invokeRerun = (input: { stdout: string }) => {
      const [, rerun] =
        input.stdout.match(/next: once approved, run `([^`]+)` again/) ?? [];
      if (!rerun)
        throw new MalfunctionError('the prior run printed no re-run hint', {
          stdout: input.stdout,
        });
      const [, ...args] = rerun.split(' ');
      return invokeRhachetCliBinary({ args, cwd: repo.path, env: envUnlock() });
    };

    const resultFirst = useBeforeAll(async () =>
      invokeRhachetCliBinary({
        args: ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE'],
        cwd: repo.path,
        env: envUnlock(),
      }),
    );

    when('[t0] keyrack unlock runs on a cold session', () => {
      then('the first code renders, and the run exits 2 with the re-run', () => {
        expect(resultFirst.stdout).toContain('MOCK-CODE');
        expect(resultFirst.stdout).toContain(
          'next: once approved, run `rhx keyrack unlock --env test --key AWS_PROFILE` again',
        );
        expect(resultFirst.status).toEqual(2);
      });

      then('stdout matches snapshot', () => {
        expect(asHostSnapshotSafe(resultFirst.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] the first code is approved as the wrong user, then keyrack unlock re-runs', () => {
      const resultSecond = useBeforeAll(async () => {
        await awaitMockLogins({ count: 1 });
        mkdirSync(`${repo.path}/.aws/sso/cache`, { recursive: true });
        writeFileSync(
          ssoCacheFile(),
          JSON.stringify({
            startUrl: 'https://d-12345abcde.awsapps.com/start',
            expiresAt: '2099-01-01T00:00:00Z',
          }),
        );
        return invokeRerun({ stdout: resultFirst.stdout });
      });

      then('the mismatch names the expected and observed users', () => {
        expect(resultSecond.stdout).toContain('✗ session user mismatch');
        expect(resultSecond.stdout).toContain('expected: alice@acme.com');
        expect(resultSecond.stdout).toContain('observed: bob@acme.com');
      });

      then('the sso domain is logged out: its cache entry is gone', () => {
        expect(existsSync(ssoCacheFile())).toEqual(false);
      });

      then('a second code renders, through the same shared operation', () => {
        expect(resultSecond.stdout).toContain('which sso login?');
        expect(resultSecond.stdout).toContain('MOCK-CODE');
      });

      then('the prompt names which user to approve the code as', () => {
        expect(resultSecond.stdout).toContain('approve as alice@acme.com');
      });

      then('the run exits 2 with the re-run, so a human gates the second login', () => {
        expect(resultSecond.stdout).toContain(
          'next: once approved, run `rhx keyrack unlock --env test --key AWS_PROFILE` again',
        );
        expect(resultSecond.status).toEqual(2);
      });

      then('stdout matches snapshot', () => {
        expect(asHostSnapshotSafe(resultSecond.stdout)).toMatchSnapshot();
      });

      when('[t2] the second code is approved as the right user, then keyrack unlock re-runs', () => {
        const resultThird = useBeforeAll(async () => {
          await awaitMockLogins({ count: 2 });
          return invokeRerun({ stdout: resultSecond.stdout });
        });

        then('the session is reused as the expected user, with no third code; exit 0', () => {
          expect(resultThird.stdout).toContain('testorg.test.AWS_PROFILE');
          expect(resultThird.stdout).not.toContain('MOCK-CODE');
          expect(resultThird.status).toEqual(0);
        });

        then('stdout matches snapshot', () => {
          expect(asHostSnapshotSafe(resultThird.stdout)).toMatchSnapshot();
        });
      });
    });
  });

  /**
   * .what = a PATH dir that links every host command except `aws`
   * .why = the cli and its shell need their tools, yet no host aws may answer — so the
   *        aws-absent case proves its refusal on any host, whether or not one has aws installed
   */
  const genPathWithoutAws = (input: { dir: string }) => {
    mkdirSync(input.dir, { recursive: true });
    const dirs = (process.env.PATH ?? '').split(':').filter((d) => d && existsSync(d));
    for (const dir of dirs)
      for (const name of readdirSync(dir)) {
        if (name === 'aws') continue;
        const link = `${input.dir}/${name}`;
        if (existsSync(link)) continue;
        try {
          symlinkSync(`${dir}/${name}`, link);
        } catch (error) {
          // a peer link of the same name may race in from an earlier PATH dir; first wins
          if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
        }
      }
    return input.dir;
  };

  given('[case28] unlock on a box with no aws cli installed', () => {
    // .why = a login needs the aws cli; its absence must say how to install it, never fault
    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => genRepoWithSsoKey());

    const result = useBeforeAll(async () =>
      invokeRhachetCliBinary({
        args: ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE'],
        cwd: repo.path,
        env: {
          ...envWithMockAws(repo.path),
          PATH: genPathWithoutAws({ dir: `${repo.path}/.bin-without-aws` }),
        },
      }),
    );

    when('[t0] keyrack unlock', () => {
      then('exits with status 2, a caller-fixable cause', () => {
        expect(result.status).toEqual(2);
      });

      then('output names the absent cli and how to install it', () => {
        const output = result.stdout + result.stderr;
        expect(output).toContain('aws cli not found');
        expect(output).toContain('install the aws cli v2');
      });

      then('stdout matches snapshot', () => {
        expect(asHostSnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case29] guided set as a robot, with no tty to answer the wizard', () => {
    // .why = the wizard asks questions only a human at a tty can answer; a robot must be told
    //        how to proceed, never hang on a prompt no one will read
    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => genRepoWithEquivalentProfile());

    const result = useBeforeAll(async () =>
      invokeRhachetCliBinary({
        args: ['keyrack', 'set', '--key', 'AWS_PROFILE', '--env', 'test', '--vault', 'aws.config'],
        cwd: repo.path,
        env: envWithMockAws(repo.path),
        timeoutMs: 60_000,
      }),
    );

    when('[t0] keyrack set --vault aws.config, with no --exid and no tty', () => {
      then('exits with status 2, and never hangs', () => {
        expect(result.signal).toEqual(null);
        expect(result.status).toEqual(2);
      });

      then('the fix names a human at a terminal, the handoff a robot owes', () => {
        expect(`${result.stdout}${result.stderr}`).toContain(
          'a human runs the guided setup at a terminal',
        );
      });

      then('output matches snapshot', () => {
        expect(
          asHostSnapshotSafe(`${result.stdout}\n---stderr---\n${result.stderr}`),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case30] unlock at a terminal on a headless box, approved while keyrack waits', () => {
    // .why = a human at a tty gets the code and keyrack waits for the approval, so one run ends
    //        unlocked, with no re-run asked of anyone
    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => genRepoWithSsoKey());

    const result = useBeforeAll(async () =>
      spawnSync(
        'node',
        [
          PTY_WITH_ANSWERS,
          `${RHACHET_BIN} keyrack unlock --env test --key AWS_PROFILE`,
          'never-prompted',
        ],
        {
          encoding: 'utf-8',
          cwd: repo.path,
          env: {
            ...process.env,
            ...envWithMockAws(repo.path),
            MOCK_AWS_IDENTITY_STAGES: 'invalid,alice',
            MOCK_AWS_STATE_FILE: `${repo.path}/.mock-aws-stages`,
            MOCK_AWS_SSO_LOGIN_HOLD_SECONDS: '3',
          },
          timeout: 60000,
        },
      ),
    );

    when('[t0] keyrack unlock over a pseudo-tty, cold session', () => {
      then('the device code renders for the human', () => {
        expect(result.stdout).toContain('which sso login?');
        expect(result.stdout).toContain('MOCK-CODE');
      });

      then('keyrack waits for the approval, so no re-run is asked', () => {
        expect(result.stdout).not.toContain('again');
        expect(result.stdout).not.toContain('no live reader');
      });

      then('the one run ends unlocked, exit 0', () => {
        expect(result.stdout).toContain('testorg.test.AWS_PROFILE');
        expect(result.status).toEqual(0);
      });

      then('stdout matches snapshot', () => {
        // the daemon pid varies per run
        expect(
          asPtySnapshotSafe(result.stdout).replace(/\(pid: \d+\)/g, '(pid: $PID)'),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case31] unlock where a prior run left a stale in-flight record', () => {
    // .why = a record whose poller is long dead must never re-render its old code; the re-run
    //        starts a fresh login and renders the fresh code
    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const scene = useBeforeAll(async () => {
      const repo = await genRepoWithSsoKey();
      const runtimeDir = `${repo.path}/.runtime`;
      mkdirSync(runtimeDir, { recursive: true });

      // seed the record and log a dead poller would have left, keyed as the cli keys them
      const slot = getOneAwsSsoLoginSlot({
        profileName: 'testorg.dev',
        configFile: `${repo.path}/.aws/config`,
      });
      const key = createHash('sha256')
        .update(`${slot.configFile}::${slot.target}`)
        .digest('hex')
        .slice(0, 16);
      // the cli keeps its records in a per-user dir, mode 0700
      const dir = `${runtimeDir}/keyrack.sso-login.${process.getuid?.()}`;
      mkdirSync(dir, { recursive: true, mode: 0o700 });
      const base = `${dir}/keyrack.sso-login.${key}`;
      writeFileSync(
        `${base}.json`,
        JSON.stringify({ pid: 2 ** 22 + 1, startedAt: '2020-01-01T00:00:00.000Z' }),
      );
      writeFileSync(
        `${base}.log`,
        'Then enter the code:\n\nSTALE-CODE\n\nhttps://device.sso.us-east-1.amazonaws.com/?user_code=STALE-CODE\n',
      );
      return { repo, runtimeDir, base };
    });

    const result = useBeforeAll(async () =>
      invokeRhachetCliBinary({
        args: ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE'],
        cwd: scene.repo.path,
        env: {
          ...envWithMockAws(scene.repo.path),
          XDG_RUNTIME_DIR: scene.runtimeDir,
          MOCK_AWS_IDENTITY_STAGES: 'invalid,alice',
          MOCK_AWS_STATE_FILE: `${scene.repo.path}/.mock-aws-stages`,
          MOCK_AWS_SSO_LOGIN_HOLD_SECONDS: '3',
        },
      }),
    );

    when('[t0] keyrack unlock re-runs over the stale record', () => {
      then('the stale code never renders', () => {
        expect(result.stdout).not.toContain('STALE-CODE');
      });

      then('a fresh login renders a fresh code', () => {
        expect(result.stdout).toContain('which sso login?');
        expect(result.stdout).toContain('MOCK-CODE');
      });

      then('the record now names a live poller, not the dead one', () => {
        const record = JSON.parse(readFileSync(`${scene.base}.json`, 'utf-8'));
        expect(record.pid).not.toEqual(2 ** 22 + 1);
        expect(record.startedAt).not.toEqual('2020-01-01T00:00:00.000Z');
      });

      then('stdout matches snapshot', () => {
        expect(asHostSnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case32] two unlocks race for one cold sso session', () => {
    // .why = two robots that unlock at once must share one login and one code, never mint two
    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => genRepoWithSsoKey());

    const results = useBeforeAll(async () => {
      const invoke = () =>
        invokeRhachetCliBinaryAsync({
          args: ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE'],
          cwd: repo.path,
          env: {
            ...envWithMockAws(repo.path),
            MOCK_AWS_IDENTITY_STAGES: 'invalid,alice',
            MOCK_AWS_STATE_FILE: `${repo.path}/.mock-aws-stages`,
            MOCK_AWS_ARGS_FILE: `${repo.path}/.mock-aws-args`,
            MOCK_AWS_SSO_LOGIN_HOLD_SECONDS: '3',
          },
        });
      const [first, second] = await Promise.all([invoke(), invoke()]);
      return { racers: [first, second] };
    });

    when('[t0] both keyrack unlocks run at once', () => {
      then('the aws cli is asked for exactly one login', () => {
        const logins = readFileSync(`${repo.path}/.mock-aws-args`, 'utf-8')
          .split('\n')
          .filter((line) => line.startsWith('sso login'));
        expect(logins).toHaveLength(1);
      });

      then('each racer renders the one code, and exits 2 with the re-run', () => {
        for (const result of results.racers) {
          expect(result.stdout).toContain('MOCK-CODE');
          expect(result.stdout).toContain(
            'next: once approved, run `rhx keyrack unlock --env test --key AWS_PROFILE` again',
          );
          expect(result.status).toEqual(2);
        }
      });

      then('stdout of both racers matches snapshot', () => {
        // which racer claims the slot first varies per run; the pair, sorted, does not
        const outputs = results.racers
          .map((result) => asHostSnapshotSafe(result.stdout))
          .sort();
        expect(outputs).toMatchSnapshot();
      });
    });
  });

  given('[case33] unlock with a duration on a headless box with no live reader', () => {
    // .why = the re-run must repeat the caller's whole ask; a dropped --duration would hand the
    //        caller a session of the default length once the human approves
    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => genRepoWithSsoKey());

    const result = useBeforeAll(async () =>
      invokeRhachetCliBinary({
        args: ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE', '--duration', '2h'],
        cwd: repo.path,
        env: {
          ...envWithMockAws(repo.path),
          MOCK_AWS_IDENTITY_STAGES: 'invalid,alice',
          MOCK_AWS_STATE_FILE: `${repo.path}/.mock-aws-stages`,
          MOCK_AWS_SSO_LOGIN_HOLD_SECONDS: '3',
        },
      }),
    );

    when('[t0] keyrack unlock --duration 2h, before the code is approved', () => {
      then('the re-run hint keeps the duration', () => {
        expect(result.stdout).toContain(
          'next: once approved, run `rhx keyrack unlock --env test --key AWS_PROFILE --duration 2h` again',
        );
        expect(result.status).toEqual(2);
      });
    });
  });

  given('[case35] unlock as a top-level owner on a headless box with no live reader', () => {
    // .what = `rhx keyrack --owner X unlock` detaches, and its printed re-run names X
    // .why = the re-run must reach the rack the first run read; a hint that drops the
    //        top-level owner sends the human to the default rack, where the key is absent

    // cleanup daemon between cases
    beforeAll(() => killKeyrackDaemonForTests({ owner: 'robo' }));
    afterAll(() => killKeyrackDaemonForTests({ owner: 'robo' }));

    const repo = useBeforeAll(async () => genRepoWithSsoKey({ owner: 'robo' }));

    // sts@login0 invalid → login (held open) → sts@login1 alice, once the hold ends
    const envUnlock = () => ({
      ...envWithMockAws(repo.path),
      MOCK_AWS_IDENTITY_STAGES: 'invalid,alice',
      MOCK_AWS_STATE_FILE: `${repo.path}/.mock-aws-stages`,
      MOCK_AWS_SSO_LOGIN_HOLD_SECONDS: '3',
    });

    when('[t0] keyrack --owner robo unlock before the code is approved', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: [
            'keyrack', '--owner', 'robo', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE',
          ],
          cwd: repo.path,
          env: envUnlock(),
        }),
      );

      then('exits with status 2', () => {
        expect(result.status).toEqual(2);
      });

      then('the re-run names the owner the first run read', () => {
        expect(result.stdout).toContain('MOCK-CODE');
        expect(result.stdout).toContain(
          'next: once approved, run `rhx keyrack unlock --owner robo --env test --key AWS_PROFILE` again',
        );
      });
    });
  });

  given('[case34] unlock at a terminal, and the device code expires unapproved', () => {
    // .why = a human who waited until the code expired is told it expired and how to get a
    //        fresh one, never a generic login failure
    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => genRepoWithSsoKey());

    const result = useBeforeAll(async () =>
      spawnSync(
        'node',
        [
          PTY_WITH_ANSWERS,
          `${RHACHET_BIN} keyrack unlock --env test --key AWS_PROFILE`,
          'never-prompted',
        ],
        {
          encoding: 'utf-8',
          cwd: repo.path,
          env: {
            ...process.env,
            ...envWithMockAws(repo.path),
            MOCK_AWS_IDENTITY_STAGES: 'invalid,alice',
            MOCK_AWS_STATE_FILE: `${repo.path}/.mock-aws-stages`,
            MOCK_AWS_SSO_LOGIN_EXPIRE: '1',
          },
          timeout: 60000,
        },
      ),
    );

    when('[t0] keyrack unlock over a pseudo-tty, and no one approves', () => {
      then('the device code renders for the human', () => {
        expect(result.stdout).toContain('MOCK-CODE');
      });

      then('keyrack names the expiry and the fresh-code fix', () => {
        expect(result.stdout).toContain('expired');
        expect(result.stdout).toContain('keyrack unlock');
      });

      then('it exits 2, a constraint the human fixes', () => {
        expect(result.status).toEqual(2);
      });

      then('stdout matches snapshot', () => {
        expect(
          asPtySnapshotSafe(result.stdout).replace(/\(pid: \d+\)/g, '(pid: $PID)'),
        ).toMatchSnapshot();
      });
    });
  });
});
