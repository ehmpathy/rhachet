import {
  appendFileSync,
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { hostname } from 'node:os';
import { resolve } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { MalfunctionError } from 'helpful-errors';
import { type IsoDuration, toMilliseconds } from 'iso-time';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { envIsolated } from '@/blackbox/.test/infra/envIsolated';
import { genKeyrackRuntimeDir } from '@/blackbox/.test/infra/genKeyrackRuntimeDir';
import { genTestPathWithout } from '@/blackbox/.test/infra/genTestPathWithout';
import { genTestTempRepo } from '@/blackbox/.test/infra/genTestTempRepo';
import {
  asSnapshotSafe,
  invokeRhachetCliBinary,
  invokeRhachetCliBinaryAsync,
} from '@/blackbox/.test/infra/invokeRhachetCliBinary';
import { killKeyrackDaemonForTests } from '@/blackbox/.test/infra/killKeyrackDaemonForTests';
import { maskKeyrackGrantVolatiles } from '@/blackbox/.test/infra/maskKeyrackGrantVolatiles';
import { genSampleAwsSsoOidcTokenApproved } from '@src/.test/assets/genSampleAwsSsoOidcTokenApproved';
import {
  type AwsSsoOidcStubAskAnswer,
  type AwsSsoOidcStubTokenAnswer,
  genAwsSsoOidcStub,
} from '@src/.test/infra/genAwsSsoOidcStub';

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
 * .mock = the aws cli binary at the far end of PATH
 * .why = a real export needs a live sso session, which no ci runner holds
 * .real = genAwsProfileExport.awscli.integration.test.ts runs the real aws cli against hermetic
 *   config files, for its output shape, its `+00:00` expiry, and its failure path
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
  // the last good minute prints in the box's zone; one zone keeps every snapshot alike
  TZ: 'UTC',
  // keyrack's own device-code login asks sso-oidc, which no mock cli can intercept; a closed local
  //   port means no case reaches the real aws, and a case that needs a portal sets its own stub
  AWS_ENDPOINT_URL_SSO_OIDC: 'http://127.0.0.1:1',
});

/**
 * .what = the env of a case whose subject is what follows a login, not the login itself
 * .why = on a box that can open a browser, the aws cli runs the login, and the mock cli approves
 *        it at once; a headless box needs a human per device code, so no one run completes there
 */
const envWithMockAwsBrowser = (input: { home: string }) => ({
  ...envWithMockAws(input.home),
  SSH_CONNECTION: undefined,
  SSH_TTY: undefined,
  DISPLAY: ':99',
  BROWSER: 'true',
});

/**
 * .what = an approved sso token, as the stub issues it
 */
const TOKEN_APPROVED = genSampleAwsSsoOidcTokenApproved();

/**
 * .what = a local sso-oidc portal for one case, whose each issued token moves the mock aws on
 * .why = keyrack runs the device-code login itself, so the portal a headless case meets is this
 *        stub; an issued token is the login the mock aws counts, so its sts reads the next stage
 *
 * .note = every cli call made while the stub lives must be async: a spawnSync freezes the event
 *         loop the stub answers on, and the cli would wait on a portal that cannot reply
 */
const useOidcStub = (input: {
  stateFile: () => string;
  expiresIn?: IsoDuration;
}) => {
  const stub = useBeforeAll(async () =>
    genAwsSsoOidcStub({
      expiresIn: input.expiresIn,
      onTokenIssued: () => appendFileSync(input.stateFile(), 'x'),
    }),
  );
  afterAll(async () => stub.close());
  return stub;
};

/**
 * .what = the env of a headless case: the mock aws, and the stub as the sso-oidc endpoint
 */
const envWithOidcStub = (input: {
  home: string;
  stub: { endpoint: string };
}) => ({
  ...envWithMockAws(input.home),
  AWS_ENDPOINT_URL_SSO_OIDC: input.stub.endpoint,
  // the session is the token keyrack wrote: none cached reads as none, as the real cli reads it
  MOCK_AWS_IDENTITY_NEEDS_TOKEN: '1',
});

/**
 * .what = the lines of an output wider than the narrowest terminal it must fit
 * .why = no line of an output may overflow a terminal; a url or a command may run long, and so
 *        sits alone on its line, so a line whose content is only one of those is exempt
 * .note = the width is read with colour codes stripped, since they take no column
 */
const TERMINAL_COLUMNS = 80;
const getLinesOverTerminalWidth = (input: { stdout: string }): string[] =>
  Array.from(input.stdout.split('\n'), (line) =>
    line.replace(/\x1b\[[0-9;]*m/g, ''),
  )
    .filter((line) => line.length > TERMINAL_COLUMNS)
    .filter((line) => {
      const content = line.replace(/^[\s│├└─]*/, '');
      const isUrlAlone = /^(?:🔗 )?https?:\/\/\S+$/.test(content);
      const isCommandAlone = /^rhx \S.*$/.test(content);
      return !isUrlAlone && !isCommandAlone;
    });

/**
 * .what = the re-run a detached run printed, as a robot would paste it, as argv for the cli
 * .why = proves the hint itself is the command that finishes the journey
 */
const getRerunArgsFromStdout = (input: { stdout: string }): string[] => {
  const [, rerun] =
    input.stdout.match(
      /└─ then(?:, at [^,\n]+, approved or not)?\n[^\n]*└─ (rhx [^\n]+)\n/,
    ) ?? [];
  if (!rerun)
    throw new MalfunctionError('the prior run printed no re-run hint', {
      stdout: input.stdout,
      hint: "the detached tree should end in a 'then' branch over an 'rhx …' leaf; check whether that render moved",
    });
  // drop only the `rhx` bin; the rest is the argv the cli receives
  const [, ...args] = rerun.split(' ');
  return args;
};

/**
 * .what = spawn a command without a block of the event loop, as spawnSync would
 * .why = the pty cases wait on the stub, which answers only while this loop turns
 */
const spawnAsync = (input: {
  command: string;
  args: string[];
  cwd: string;
  env: Record<string, string | undefined>;
  timeout: IsoDuration;
}): Promise<{ status: number | null; stdout: string; stderr: string }> =>
  new Promise((done, fail) => {
    const child = spawn(input.command, input.args, {
      cwd: input.cwd,
      env: input.env,
      timeout: toMilliseconds(input.timeout),
      killSignal: 'SIGKILL',
    });
    // .note = deliberate mutation: a child streams its output over time
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk: Buffer) => (stdout += chunk.toString('utf-8')));
    child.stderr.on('data', (chunk: Buffer) => (stderr += chunk.toString('utf-8')));
    child.once('error', fail);
    child.once('close', (status) => done({ status, stdout, stderr }));
  });

/**
 * .what = what a case's own artifacts say of a login waiter once the cli has exited: the aws
 *         logins it spawned, and the asks of the stub that arrived after it exited
 * .why = the wish's invariant: once `keyrack unlock` exits, no process of its login is alive. a
 *        waiter would be an `aws sso login` (the mock logs each one) or a poll of the stub (which
 *        counts each ask); two intervals of silence after exit prove neither lives. only the
 *        case's own files and stub are read, never the host's process table
 */
const WAITER_SILENCE_MS = 2_500; // two of the stub's default 1s intervals, and a margin

const getLoginWaiterEvidence = async (input: {
  stub: { calls: { path: string }[] };
  loginLog: string;
}): Promise<{ loginsSpawned: string[]; tokenAsksAfterExit: number }> => {
  const countTokenAsks = () =>
    input.stub.calls.filter((each) => each.path === '/token').length;
  const asksAtExit = countTokenAsks();
  await new Promise((done) => setTimeout(done, WAITER_SILENCE_MS));
  const loginsSpawned = existsSync(input.loginLog)
    ? readFileSync(input.loginLog, 'utf-8').split('\n').filter(Boolean)
    : [];
  return { loginsSpawned, tokenAsksAfterExit: countTokenAsks() - asksAtExit };
};

/**
 * .what = the dir keyrack caches aws exports in, under a given HOME
 * .why = the acceptance cases count and inspect the cache the cli leaves on disk
 */
const cacheDirOf = (home: string): string =>
  `${home}/.rhachet/keyrack/cache/aws.export`;

/**
 * .what = a temp repo whose keyrack holds one aws.config key, `AWS_PROFILE` → `testorg.dev`, with a
 *   cold export cache
 * .why = the export cases ([case36], [case37]) each start from the same setup, in their own HOME
 */
const genAwsExportRepo = async (): Promise<{ path: string }> => {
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
    env: { ...envWithMockAws(r.path), MOCK_AWS_IDENTITY: 'alice' },
  });

  // the set roundtrip ends in a vault relock, which drops the export it made; the rm pins a cold
  //   cache for every count regardless of that relock
  rmSync(cacheDirOf(r.path), { recursive: true, force: true });
  return r;
};

/**
 * .what = the env of an export case: the mock aws on PATH, a live identity, and an export log
 * .why = the export log lets a case count how many exports the cli ran
 */
const asEnvExportCounted = (input: {
  home: string;
  mode?: 'fail';
}): Record<string, string | undefined> => ({
  ...envWithMockAws(input.home),
  MOCK_AWS_IDENTITY: 'alice',
  MOCK_AWS_EXPORT_CALLS: `${input.home}/.mock-aws-export-calls`,
  ...(input.mode ? { MOCK_AWS_EXPORT_MODE: input.mode } : {}),
});

/**
 * .what = how many exports the mock aws ran under a HOME
 */
const getAwsExportCallCount = (input: { home: string }): number => {
  const path = `${input.home}/.mock-aws-export-calls`;
  if (!existsSync(path)) return 0;
  return readFileSync(path, 'utf-8').split('\n').filter(Boolean).length;
};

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
    .replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z/g, '__TIMESTAMP__')
    // the last good minute of a device code moves with the clock
    .replace(/at \d{2}:\d{2} UTC, approved or not/g, 'at __HH:MM__ UTC, approved or not');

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
     * .why = all commands in this case need mock aws on PATH and isolated HOME; the wizard's
     *        login runs where the mock cli approves it at once, a box with a browser
     */
    const envMockAws = () => envWithMockAwsBrowser({ home: repo.path });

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
            ...envWithMockAwsBrowser({ home: repo.path }),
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
        expect(result.stdout).toContain('expected: alice@example.com');
        expect(result.stdout).toContain('observed: bob@example.com');
        expect(result.stdout).toContain('authenticated as alice@example.com');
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
              ...envWithMockAwsBrowser({ home: repo.path }),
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
              ...envWithMockAwsBrowser({ home: repo.path }),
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

    // warm the export cache with one unlock as alice, then drop the daemon so the unlock under
    //   test runs the whole vault flow again
    // .note = the set's roundtrip ends in a vault relock, which drops the cache, so the set alone
    //   leaves it cold
    const exportsWarm = useBeforeAll(async () => {
      invokeRhachetCliBinary({
        args: ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE'],
        cwd: repo.path,
        env: {
          ...envIsolated(repo.path),
          PATH: `${MOCK_AWS_CLI_DIR}:${process.env.PATH}`,
          AWS_SDK_MOCK: '1',
          MOCK_AWS_IDENTITY: 'alice',
          MOCK_AWS_EXPORT_CALLS: `${repo.path}/.mock-aws-export-calls`,
        },
      });
      killKeyrackDaemonForTests({ owner: null });
      return {
        count: getAwsExportCallCount({ home: repo.path }),
        cacheFiles: readdirSync(cacheDirOf(repo.path)).filter((name) => name.endsWith('.json')),
      };
    });

    when('[t0] keyrack unlock with invalid session that recovers to alice', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE'],
          cwd: repo.path,
          env: {
            ...envWithMockAwsBrowser({ home: repo.path }),
            // sts@login0 invalid → login → sts@login1 alice
            MOCK_AWS_IDENTITY_STAGES: 'invalid,alice',
            MOCK_AWS_STATE_FILE: `${repo.path}/.mock-aws-stages`,
            MOCK_AWS_EXPORT_CALLS: `${repo.path}/.mock-aws-export-calls`,
          },
        }),
      );

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('the warm-up unlock left one export cached', () => {
        expect(exportsWarm.count).toEqual(1);
        expect(exportsWarm.cacheFiles).toHaveLength(1);
      });

      then('each re-login replaces the warm cached creds with exactly one fresh export (case 7)', () => {
        // .note = the pre-login check reads the warm cache (no export); each login's refresh drops
        //   that entry and exports anew, so the creds served are the post-login ones. the mock
        //   appends one char to its state file per login
        const logins = readFileSync(`${repo.path}/.mock-aws-stages`, 'utf-8').length;
        expect(logins).toBeGreaterThanOrEqual(1);
        expect(getAwsExportCallCount({ home: repo.path })).toEqual(exportsWarm.count + logins);
      });

      then('output renders the no-prior-session recovery tree', () => {
        expect(result.stdout).toContain('with sso prior?');
        expect(result.stdout).toContain('clear, no prior session');
        expect(result.stdout).toContain('authenticated as alice@example.com');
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
            ...envWithMockAwsBrowser({ home: repo.path }),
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
        expect(result.stdout).toContain('authenticated as alice@example.com');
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

    // sts@login0 invalid → the stub issues a token → sts@login1 alice
    const stateFile = () => `${repo.path}/.mock-aws-stages`;
    const stub = useOidcStub({ stateFile });
    const envUnlock = () => ({
      ...envWithOidcStub({ home: repo.path, stub }),
      MOCK_AWS_IDENTITY_STAGES: 'invalid,alice',
      MOCK_AWS_STATE_FILE: stateFile(),
      MOCK_AWS_LOGIN_LOG: `${repo.path}/.mock-aws-logins`,
    });

    const resultFirst = useBeforeAll(async () => {
      const result = await invokeRhachetCliBinaryAsync({
        args: ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE'],
        cwd: repo.path,
        env: envUnlock(),
      });
      // read at once, before any later step could spawn aught
      const waiter = await getLoginWaiterEvidence({
        stub,
        loginLog: `${repo.path}/.mock-aws-logins`,
      });
      return { ...result, waiter };
    });

    when('[t0] keyrack unlock before the code is approved', () => {
      const result = resultFirst;

      then('exits with status 2', () => {
        expect(result.status).toEqual(2);
      });

      then('no process of the login is alive once unlock exits', () => {
        expect(result.waiter).toEqual({ loginsSpawned: [], tokenAsksAfterExit: 0 });
      });

      then('output prints the code, the last good minute, and the exact re-run', () => {
        expect(result.stdout).toContain(stub.sentinels.userCode);
        expect(result.stdout).toContain('not yet approved');
        expect(result.stdout).toMatch(
          /└─ then, at \d{2}:\d{2} UTC, approved or not\n[^\n]*└─ rhx keyrack unlock --env test --key AWS_PROFILE\n/,
        );
      });

      then('output asks the robot to send the link and the code to its sponsor', () => {
        expect(result.stdout).toContain(
          '├─ send the link and the code to your sponsor\n',
        );
      });

      then('the device code and client secret appear in no output', () => {
        const output = result.stdout + result.stderr;
        expect(output).not.toContain(stub.sentinels.deviceCode);
        expect(output).not.toContain(stub.sentinels.clientSecret);
      });

      then('no line overflows a terminal, save a url or a command alone on its line', () => {
        expect(
          getLinesOverTerminalWidth({ stdout: asHostSnapshotSafe(result.stdout) }),
        ).toEqual([]);
      });

      then('stdout matches snapshot', () => {
        expect(asHostSnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] keyrack unlock again, after the code is approved', () => {
      const result = useBeforeAll(async () => {
        // the sponsor approves; the re-run waits out the ask interval, as aws asks of a poller
        stub.setTokenAnswers({ answers: [TOKEN_APPROVED] });
        await new Promise((done) => setTimeout(done, 1_100));
        return invokeRhachetCliBinaryAsync({
          args: getRerunArgsFromStdout(resultFirst),
          cwd: repo.path,
          env: envUnlock(),
        });
      });

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('output ends approved, with no second code', () => {
        expect(result.stdout).toContain('testorg.test.AWS_PROFILE');
        expect(result.stdout).toContain('✓ approved');
        expect(result.stdout).not.toContain(stub.sentinels.userCode);
      });

      then('the token lands where every aws reader looks, and never in the output', () => {
        const cacheDir = `${repo.path}/.aws/sso/cache`;
        const tokens = readdirSync(cacheDir).filter((name) =>
          readFileSync(`${cacheDir}/${name}`, 'utf-8').includes(
            'stub-access-token-sentinel',
          ),
        );
        expect(tokens).toHaveLength(1);
        expect(result.stdout + result.stderr).not.toContain('stub-access-token-sentinel');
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

      then('output asks the sponsor to approve in the tab on this box, never to take a code', () => {
        expect(result.stdout).toContain(
          '├─ ask your sponsor to approve, in the tab open on this box\n',
        );
        expect(result.stdout).not.toContain('the link and the code');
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
    const stub = useOidcStub({ stateFile: () => `${repo.path}/.mock-aws-stages` });

    const result = useBeforeAll(async () =>
      invokeRhachetCliBinaryAsync({
        args: [
          'keyrack', 'get', '--key', 'AWS_PROFILE', '--env', 'test',
          '--unlock', '--value',
        ],
        cwd: repo.path,
        env: {
          ...envWithOidcStub({ home: repo.path, stub }),
          MOCK_AWS_IDENTITY_STAGES: 'invalid,alice',
          MOCK_AWS_STATE_FILE: `${repo.path}/.mock-aws-stages`,
        },
      }),
    );

    when('[t0] keyrack get before the code is approved', () => {
      then('exits with status 2', () => {
        expect(result.status).toEqual(2);
      });

      then('stdout holds no login tree and no code', () => {
        expect(result.stdout).not.toContain(stub.sentinels.userCode);
        expect(result.stdout).not.toContain('keyrack unlock');
      });

      then('stderr holds the code and the re-run of the get, for the human', () => {
        expect(result.stderr).toContain(stub.sentinels.userCode);
        expect(result.stderr).toMatch(
          /then, at \d{2}:\d{2} UTC, approved or not\n[^\n]*└─ rhx keyrack get --key AWS_PROFILE --env test --unlock --output value\n/,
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
    //        stderr, and the errored entry carries the re-run of the robot's own json ask
    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => genRepoWithSsoKey());
    const stub = useOidcStub({ stateFile: () => `${repo.path}/.mock-aws-stages` });

    const result = useBeforeAll(async () =>
      invokeRhachetCliBinaryAsync({
        args: ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE', '--json'],
        cwd: repo.path,
        env: {
          ...envWithOidcStub({ home: repo.path, stub }),
          MOCK_AWS_IDENTITY_STAGES: 'invalid,alice',
          MOCK_AWS_STATE_FILE: `${repo.path}/.mock-aws-stages`,
        },
      }),
    );

    when('[t0] keyrack unlock before the code is approved', () => {
      then('exits with status 2', () => {
        expect(result.status).toEqual(2);
      });

      then('stdout parses as json, with the key as an errored entry', () => {
        const payload = JSON.parse(result.stdout);
        expect(payload.unlocked).toEqual([]);
        expect(payload.omitted).toHaveLength(1);
        expect(payload.omitted[0].slug).toEqual('testorg.test.AWS_PROFILE');
        expect(payload.omitted[0].reason).toEqual('errored');
      });

      then('the errored entry carries why, and the re-run of the json ask', () => {
        const omitted = JSON.stringify(JSON.parse(result.stdout).omitted[0]);
        expect(omitted).toContain('sso login awaits approval');
        expect(omitted).toMatch(
          /once approved, or at \d{2}:\d{2} UTC at the latest, run: rhx keyrack unlock --env test --key AWS_PROFILE --json/,
        );
      });

      then('the errored entry asks the robot to pass the code to its sponsor', () => {
        const entry = JSON.stringify(JSON.parse(result.stdout).omitted[0]);
        expect(entry).toContain('send the link and the code to your sponsor');
      });

      then('stdout holds no login tree and no code', () => {
        expect(result.stdout).not.toContain(stub.sentinels.userCode);
        expect(result.stdout).not.toContain('which sso login?');
      });

      then('stderr holds the code and the re-run, for the human', () => {
        expect(result.stderr).toContain(stub.sentinels.userCode);
        expect(result.stderr).toMatch(
          /then, at \d{2}:\d{2} UTC, approved or not\n[^\n]*└─ rhx keyrack unlock --env test --key AWS_PROFILE --json\n/,
        );
      });

      then('the device code and client secret appear in neither stream', () => {
        const output = result.stdout + result.stderr;
        expect(output).not.toContain(stub.sentinels.deviceCode);
        expect(output).not.toContain(stub.sentinels.clientSecret);
      });

      then('stderr matches snapshot', () => {
        expect(asHostSnapshotSafe(result.stderr)).toMatchSnapshot();
      });

      then('stdout, the json contract, matches snapshot', () => {
        // the stack names host paths and lines, so the snapshot drops it; the minute is masked
        const contract = JSON.parse(result.stdout, (key, value) =>
          key === 'stack' ? '__STACK__' : value,
        );
        expect(
          asHostSnapshotSafe(JSON.stringify(contract, null, 2)).replace(
            /\d{2}:\d{2} UTC/g,
            '__HH:MM__ UTC',
          ),
        ).toMatchSnapshot();
      });
    });
  });
  // .note = [case23] (an aws cli older than its device-code flag) is retired: keyrack runs the
  //         device-code login itself via sso-oidc, so no aws cli is asked for a device code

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
          ...envWithMockAwsBrowser({ home: repo.path }),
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
          ...envWithMockAwsBrowser({ home: repo.path }),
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

    // sts@login0 invalid → token 1 issued as bob → sts@login1 bob → token 2 → sts@login2 alice
    const stateFile = () => `${repo.path}/.mock-aws-stages`;
    const stub = useOidcStub({ stateFile });
    const envUnlock = () => ({
      ...envWithOidcStub({ home: repo.path, stub }),
      MOCK_AWS_IDENTITY_STAGES: 'invalid,bob,alice',
      MOCK_AWS_STATE_FILE: stateFile(),
    });

    // the sso cache entry for the key's portal, which a wrong-user re-run must clear
    const ssoCacheFile = () => `${repo.path}/.aws/sso/cache/wrong-user.json`;

    /**
     * .what = the sponsor approves the code that waits, then the literal re-run a prior run
     *         printed runs, as a robot would paste it, once the ask interval has passed
     * .why = proves the hint itself is the command that finishes the journey
     */
    const invokeRerunOnceApproved = async (input: { stdout: string }) => {
      stub.setTokenAnswers({ answers: [TOKEN_APPROVED] });
      await new Promise((done) => setTimeout(done, 1_100));
      return invokeRhachetCliBinaryAsync({
        args: getRerunArgsFromStdout(input),
        cwd: repo.path,
        env: envUnlock(),
      });
    };

    const resultFirst = useBeforeAll(async () =>
      invokeRhachetCliBinaryAsync({
        args: ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE'],
        cwd: repo.path,
        env: envUnlock(),
      }),
    );

    when('[t0] keyrack unlock runs on a cold session', () => {
      then('the first code renders, and the run exits 2 with the re-run', () => {
        expect(resultFirst.stdout).toContain(stub.sentinels.userCode);
        expect(resultFirst.stdout).toMatch(
          /└─ then, at \d{2}:\d{2} UTC, approved or not\n[^\n]*└─ rhx keyrack unlock --env test --key AWS_PROFILE\n/,
        );
        expect(resultFirst.status).toEqual(2);
      });

      then('stdout matches snapshot', () => {
        expect(asHostSnapshotSafe(resultFirst.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] the first code is approved as the wrong user, then keyrack unlock re-runs', () => {
      const resultSecond = useBeforeAll(async () => {
        mkdirSync(`${repo.path}/.aws/sso/cache`, { recursive: true });
        writeFileSync(
          ssoCacheFile(),
          JSON.stringify({
            startUrl: 'https://d-12345abcde.awsapps.com/start',
            expiresAt: '2099-01-01T00:00:00Z',
          }),
        );
        return invokeRerunOnceApproved({ stdout: resultFirst.stdout });
      });

      then('the re-run redeems the approval, then names the expected and observed users', () => {
        // .note = the re-run writes the token, so the mismatch shows after its login, never as a
        //         prior session a background process had written
        expect(resultSecond.stdout).toContain('✓ approved');
        expect(resultSecond.stdout).toContain('wrong user, logout sso session');
        expect(resultSecond.stdout).toContain('expected: alice@example.com');
        expect(resultSecond.stdout).toContain('observed: bob@example.com');
      });

      then('the sso domain is logged out: its cache entry is gone', () => {
        expect(existsSync(ssoCacheFile())).toEqual(false);
      });

      then('a second code renders, through the same shared operation', () => {
        expect(resultSecond.stdout).toContain('which sso login?');
        expect(resultSecond.stdout).toContain(stub.sentinels.userCode);
      });

      then('the prompt names which user to approve the code as', () => {
        expect(resultSecond.stdout).toContain('approve as alice@example.com');
      });

      then('the run exits 2 with the re-run, so a human gates the second login', () => {
        expect(resultSecond.stdout).toMatch(
          /└─ then, at \d{2}:\d{2} UTC, approved or not\n[^\n]*└─ rhx keyrack unlock --env test --key AWS_PROFILE\n/,
        );
        expect(resultSecond.status).toEqual(2);
      });

      then('stdout matches snapshot', () => {
        expect(asHostSnapshotSafe(resultSecond.stdout)).toMatchSnapshot();
      });

      when('[t2] the second code is approved as the right user, then keyrack unlock re-runs', () => {
        const resultThird = useBeforeAll(async () =>
          invokeRerunOnceApproved({ stdout: resultSecond.stdout }),
        );

        then('the session is reused as the expected user, with no third code; exit 0', () => {
          expect(resultThird.stdout).toContain('testorg.test.AWS_PROFILE');
          expect(resultThird.stdout).not.toContain(stub.sentinels.userCode);
          expect(resultThird.status).toEqual(0);
        });

        then('stdout matches snapshot', () => {
          expect(asHostSnapshotSafe(resultThird.stdout)).toMatchSnapshot();
        });
      });
    });
  });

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
          // the caller's PATH minus any `aws`, so the absence belongs to the case, never the host
          PATH: genTestPathWithout({
            binaries: ['aws'],
            into: genTempDir({ slug: 'aws-absent-path' }),
            path: process.env.PATH ?? '',
          }),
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
        expect(output).toContain('install aws cli v2.22+');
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
    const stub = useOidcStub({ stateFile: () => `${repo.path}/.mock-aws-stages` });

    const result = useBeforeAll(async () => {
      // the sponsor approves on the second ask, while keyrack waits at the terminal
      stub.setTokenAnswers({ answers: ['unapproved', TOKEN_APPROVED] });
      return spawnAsync({
        command: 'node',
        args: [
          PTY_WITH_ANSWERS,
          `${RHACHET_BIN} keyrack unlock --env test --key AWS_PROFILE`,
          'never-prompted',
        ],
        cwd: repo.path,
        env: {
          ...process.env,
          ...envWithOidcStub({ home: repo.path, stub }),
          MOCK_AWS_IDENTITY_STAGES: 'invalid,alice',
          MOCK_AWS_STATE_FILE: `${repo.path}/.mock-aws-stages`,
        },
        timeout: { seconds: 60 },
      });
    });

    when('[t0] keyrack unlock over a pseudo-tty, cold session', () => {
      then('the device code renders for the human', () => {
        expect(result.stdout).toContain('which sso login?');
        expect(result.stdout).toContain(stub.sentinels.userCode);
      });

      then('keyrack asked aws each interval, in its own process, until the approval', () => {
        const asks = stub.calls.filter((call) => call.path === '/token');
        expect(asks).toHaveLength(2);
      });

      then('keyrack waits for the approval, so no re-run is asked', () => {
        expect(result.stdout).not.toMatch(/└─ then(, at [^\n]*)?\r?\n[^\n]*└─ rhx keyrack/);
        expect(result.stdout).not.toContain('not yet approved');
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

  given('[case31] unlock where a prior run left a code that has since died', () => {
    // .why = a code past its life must never re-render; the re-run says it died, asks aws naught
    //        of it, and starts a fresh login with a fresh code
    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => genRepoWithSsoKey());
    // a code that dies one second after it is minted
    const stub = useOidcStub({
      stateFile: () => `${repo.path}/.mock-aws-stages`,
      expiresIn: { seconds: 1 },
    });
    const envUnlock = () => ({
      ...envWithOidcStub({ home: repo.path, stub }),
      MOCK_AWS_IDENTITY_STAGES: 'invalid,alice',
      MOCK_AWS_STATE_FILE: `${repo.path}/.mock-aws-stages`,
    });

    const result = useBeforeAll(async () => {
      const args = ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE'];
      await invokeRhachetCliBinaryAsync({ args, cwd: repo.path, env: envUnlock() });
      await new Promise((done) => setTimeout(done, 1_200));
      const callsBefore = stub.calls.length;
      const rerun = await invokeRhachetCliBinaryAsync({
        args,
        cwd: repo.path,
        env: envUnlock(),
      });
      return { ...rerun, calls: stub.calls.slice(callsBefore) };
    });

    when('[t0] keyrack unlock re-runs past the death of the prior code', () => {
      then('it says the prior code expired, and that an approval of it is lost', () => {
        expect(result.stdout).toMatch(
          /✗ the prior code expired\r?\n[^\n]*└─ an approval of it is lost; a fresh one follows\r?\n/,
        );
      });

      then('it asks aws naught of the dead code, and starts one fresh login', () => {
        const paths = result.calls.map((call) => call.path);
        expect(paths).toEqual(['/client/register', '/device_authorization']);
      });

      then('a fresh code renders, and the run exits 2 with the re-run', () => {
        expect(result.stdout).toContain(stub.sentinels.userCode);
        expect(result.status).toEqual(2);
      });

      then('stdout matches snapshot', () => {
        expect(asHostSnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });
  });

  /** the line a run prints when it finds a peer's start claim in the slot */
  const CLAIM_WAIT_LINE = /[^\n]*⏳ waits on a peer's claim to start a login[^\n]*\r?\n/;

  given('[case32] two unlocks race for one cold sso session', () => {
    // .why = two robots that unlock at once must share one login and one code, never mint two
    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => genRepoWithSsoKey());
    const stub = useOidcStub({ stateFile: () => `${repo.path}/.mock-aws-stages` });

    const results = useBeforeAll(async () => {
      const invoke = () =>
        invokeRhachetCliBinaryAsync({
          args: ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE'],
          cwd: repo.path,
          env: {
            ...envWithOidcStub({ home: repo.path, stub }),
            MOCK_AWS_IDENTITY_STAGES: 'invalid,alice',
            MOCK_AWS_STATE_FILE: `${repo.path}/.mock-aws-stages`,
          },
        });
      const [first, second] = await Promise.all([invoke(), invoke()]);
      return { racers: [first, second] };
    });

    when('[t0] both keyrack unlocks run at once', () => {
      then('aws is asked for exactly one login', () => {
        const starts = stub.calls.filter(
          (call) => call.path === '/device_authorization',
        );
        expect(starts).toHaveLength(1);
      });

      then('each racer renders the one code, and exits 2 with the re-run', () => {
        for (const result of results.racers) {
          expect(result.stdout).toContain(stub.sentinels.userCode);
          expect(result.stdout).toMatch(
            /└─ then, at \d{2}:\d{2} UTC, approved or not\n[^\n]*└─ rhx keyrack unlock --env test --key AWS_PROFILE\n/,
          );
          expect(result.status).toEqual(2);
        }
      });

      then('at most one racer waits on a claim, since the one that claims never waits', () => {
        const waiters = results.racers.filter((result) =>
          CLAIM_WAIT_LINE.test(result.stdout),
        );
        expect(waiters.length).toBeLessThanOrEqual(1);
      });

      then('stdout of both racers matches snapshot', () => {
        // which racer claims the slot first varies per run; the pair, sorted, does not. whether
        // the loser reads the claim (and says it waits) or the record a moment later is a race,
        // so its wait line is asserted above and dropped here
        const outputs = Array.from(results.racers, (result) =>
          asHostSnapshotSafe(result.stdout).replace(CLAIM_WAIT_LINE, ''),
        ).sort();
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
    const stub = useOidcStub({ stateFile: () => `${repo.path}/.mock-aws-stages` });

    const result = useBeforeAll(async () =>
      invokeRhachetCliBinaryAsync({
        args: ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE', '--duration', '2h'],
        cwd: repo.path,
        env: {
          ...envWithOidcStub({ home: repo.path, stub }),
          MOCK_AWS_IDENTITY_STAGES: 'invalid,alice',
          MOCK_AWS_STATE_FILE: `${repo.path}/.mock-aws-stages`,
        },
      }),
    );

    when('[t0] keyrack unlock --duration 2h, before the code is approved', () => {
      then('the re-run hint keeps the duration', () => {
        expect(result.stdout).toMatch(
          /└─ then, at \d{2}:\d{2} UTC, approved or not\n[^\n]*└─ rhx keyrack unlock --env test --key AWS_PROFILE --duration 2h\n/,
        );
        expect(result.status).toEqual(2);
      });

      then('stdout matches snapshot', () => {
        expect(asHostSnapshotSafe(result.stdout)).toMatchSnapshot();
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
    const stub = useOidcStub({ stateFile: () => `${repo.path}/.mock-aws-stages` });

    // sts@login0 invalid → the stub issues a token → sts@login1 alice
    const envUnlock = () => ({
      ...envWithOidcStub({ home: repo.path, stub }),
      MOCK_AWS_IDENTITY_STAGES: 'invalid,alice',
      MOCK_AWS_STATE_FILE: `${repo.path}/.mock-aws-stages`,
    });

    when('[t0] keyrack --owner robo unlock before the code is approved', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinaryAsync({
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
        expect(result.stdout).toContain(stub.sentinels.userCode);
        expect(result.stdout).toMatch(
          /└─ then, at \d{2}:\d{2} UTC, approved or not\n[^\n]*└─ rhx keyrack unlock --owner robo --env test --key AWS_PROFILE\n/,
        );
      });

      then('stdout matches snapshot', () => {
        expect(asHostSnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case34] unlock at a terminal, and the device code expires unapproved', () => {
    // .why = a human who waited until the code expired is told it expired, and keyrack shows a
    //        fresh code in the same wait, never a generic login failure
    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => genRepoWithSsoKey());
    const stub = useOidcStub({ stateFile: () => `${repo.path}/.mock-aws-stages` });

    const result = useBeforeAll(async () => {
      // aws reports the first code expired; the sponsor approves the fresh one on its second ask
      stub.setTokenAnswers({ answers: ['expired', 'unapproved', TOKEN_APPROVED] });
      return spawnAsync({
        command: 'node',
        args: [
          PTY_WITH_ANSWERS,
          `${RHACHET_BIN} keyrack unlock --env test --key AWS_PROFILE`,
          'never-prompted',
        ],
        cwd: repo.path,
        env: {
          ...process.env,
          ...envWithOidcStub({ home: repo.path, stub }),
          MOCK_AWS_IDENTITY_STAGES: 'invalid,alice',
          MOCK_AWS_STATE_FILE: `${repo.path}/.mock-aws-stages`,
        },
        timeout: { seconds: 60 },
      });
    });

    when('[t0] keyrack unlock over a pseudo-tty, and the first code expires', () => {
      then('the device code renders for the human', () => {
        expect(result.stdout).toContain(stub.sentinels.userCode);
      });

      then('keyrack names the expiry, and a fresh code follows in the same wait', () => {
        expect(result.stdout).toMatch(/✗ the prior code expired\r?\n/);
        const starts = stub.calls.filter(
          (call) => call.path === '/device_authorization',
        );
        expect(starts).toHaveLength(2);
      });

      then('the fresh code, once approved, ends the one run unlocked, exit 0', () => {
        expect(result.stdout).toContain('✓ approved');
        expect(result.stdout).toContain('testorg.test.AWS_PROFILE');
        expect(result.status).toEqual(0);
      });

      then('stdout matches snapshot', () => {
        expect(
          asPtySnapshotSafe(result.stdout).replace(/\(pid: \d+\)/g, '(pid: $PID)'),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case36] repeated unlocks of one profile share one export (ehmpathy/rhachet#656)', () => {
    // .what = the aws export runs once per profile per box, then a disk cache serves it
    // .why = a jest env that unlocks one profile many times ran `aws configure export-credentials`
    //        per unlock; the export is now single-flight behind an owner-only cache

    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => genAwsExportRepo());
    const envCounted = () => asEnvExportCounted({ home: repo.path });
    const getExportCallCount = () =>
      getAwsExportCallCount({ home: repo.path });

    when('[t0] keyrack unlock runs twice for one profile', () => {
      const results = useBeforeAll(async () => {
        const first = invokeRhachetCliBinary({
          args: ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE'],
          cwd: repo.path,
          env: envCounted(),
        });
        const second = invokeRhachetCliBinary({
          args: ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE'],
          cwd: repo.path,
          env: envCounted(),
        });
        return { first, second };
      });

      then('both exit 0', () => {
        expect(results.first.status).toEqual(0);
        expect(results.second.status).toEqual(0);
      });

      then('the aws cli exported once across both unlocks', () => {
        expect(getExportCallCount()).toEqual(1);
      });

      then('the cache file is readable only by its owner, in an owner-only dir', () => {
        const dir = cacheDirOf(repo.path);
        const files = readdirSync(dir).filter((name) => name.endsWith('.json'));
        expect(files).toHaveLength(1);
        expect(statSync(dir).mode & 0o777).toEqual(0o700);
        expect(statSync(`${dir}/${files[0]}`).mode & 0o777).toEqual(0o600);
      });

      then('no credential value reaches stdout or stderr', () => {
        for (const result of [results.first, results.second]) {
          const output = result.stdout + result.stderr;
          expect(output).not.toContain('MockSecretAccessKey');
          expect(output).not.toContain('AKIA_MOCK_ACCESS_KEY_123');
          expect(output).not.toContain('MockSessionToken');
        }
      });

      then('the two unlock rows match snapshot: the cached unlock renders the same row as the cold one', () => {
        expect({
          first: maskKeyrackGrantVolatiles({ stdout: asSnapshotSafe(results.first.stdout) }),
          second: maskKeyrackGrantVolatiles({ stdout: asSnapshotSafe(results.second.stdout) }),
        }).toMatchSnapshot();
      });
    });

    when('[t1] keyrack relock, then keyrack unlock again', () => {
      // .note = runs after [t0], so the daemon holds the grant and the cache holds its export
      const results = useBeforeAll(async () => {
        const filesBefore = readdirSync(cacheDirOf(repo.path)).filter((name) =>
          name.endsWith('.json'),
        );
        const relock = invokeRhachetCliBinary({
          args: ['keyrack', 'relock'],
          cwd: repo.path,
          env: envCounted(),
        });
        const filesAfterRelock = readdirSync(cacheDirOf(repo.path)).filter(
          (name) => name.endsWith('.json'),
        );
        const unlock = invokeRhachetCliBinary({
          args: ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE'],
          cwd: repo.path,
          env: envCounted(),
        });
        return { filesBefore, relock, filesAfterRelock, unlock };
      });

      then('the relock exits 0 and prunes the key', () => {
        expect(results.relock.status).toEqual(0);
        expect(results.relock.stdout).toContain('testorg.test.AWS_PROFILE: pruned 🔒');
      });

      then('the relock drops the cached export of the profile', () => {
        expect(results.filesBefore).toHaveLength(1);
        expect(results.filesAfterRelock).toEqual([]);
      });

      then('the next unlock exports anew', () => {
        expect(results.unlock.status).toEqual(0);
        expect(getExportCallCount()).toEqual(2);
      });
    });

    /**
     * .what = relock one key by slug, then by env, each over a held grant and a warm cache
     * .why = a relock narrowed by `--key` or `--env` must still drop the export of the aws.config
     *   grant it prunes, or owner-only creds outlive the relock on disk
     */
    const relockThenUnlock = async (input: { relockArgs: string[] }) => {
      const filesBefore = readdirSync(cacheDirOf(repo.path)).filter((name) =>
        name.endsWith('.json'),
      );
      const relock = invokeRhachetCliBinary({
        args: ['keyrack', 'relock', ...input.relockArgs],
        cwd: repo.path,
        env: envCounted(),
      });
      const filesAfterRelock = readdirSync(cacheDirOf(repo.path)).filter(
        (name) => name.endsWith('.json'),
      );
      const unlock = invokeRhachetCliBinary({
        args: ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE'],
        cwd: repo.path,
        env: envCounted(),
      });
      return {
        filesBefore,
        relock,
        filesAfterRelock,
        unlock,
        count: getExportCallCount(),
      };
    };

    when('[t2] keyrack relock --key on the held slug, then keyrack unlock again', () => {
      // .note = runs after [t1], whose unlock left the grant held and its export cached
      const results = useBeforeAll(async () =>
        relockThenUnlock({ relockArgs: ['--key', 'testorg.test.AWS_PROFILE'] }),
      );

      then('the relock exits 0 and drops the cached export', () => {
        expect(results.relock.status).toEqual(0);
        expect(results.filesBefore).toHaveLength(1);
        expect(results.filesAfterRelock).toEqual([]);
      });

      then('the relock stdout names the pruned key, and matches snapshot', () => {
        expect(results.relock.stdout).toContain('testorg.test.AWS_PROFILE: pruned 🔒');
        expect(asSnapshotSafe(results.relock.stdout)).toMatchSnapshot();
      });

      then('the next unlock exports anew', () => {
        expect(results.unlock.status).toEqual(0);
        expect(results.count).toEqual(3);
      });
    });

    when('[t3] keyrack relock --env test, then keyrack unlock again', () => {
      // .note = runs after [t2], whose unlock left the grant held and its export cached
      const results = useBeforeAll(async () =>
        relockThenUnlock({ relockArgs: ['--env', 'test'] }),
      );

      then('the relock exits 0 and drops the cached export', () => {
        expect(results.relock.status).toEqual(0);
        expect(results.filesBefore).toHaveLength(1);
        expect(results.filesAfterRelock).toEqual([]);
      });

      then('the relock stdout names the pruned key, and matches snapshot', () => {
        expect(results.relock.stdout).toContain('testorg.test.AWS_PROFILE: pruned 🔒');
        expect(asSnapshotSafe(results.relock.stdout)).toMatchSnapshot();
      });

      then('the next unlock exports anew', () => {
        expect(results.unlock.status).toEqual(0);
        expect(results.count).toEqual(4);
      });
    });
  });

  given('[case37] the export under a burst and under faults, via rhx keyrack unlock (ehmpathy/rhachet#656)', () => {
    // .what = the unlock a human runs: parallel callers share one export, and each export fault
    //         reaches the unlock row with its own fix and exit code
    // .note = each `when` prunes the daemon and drops the cache first, so its unlock meets the vault cold

    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => genAwsExportRepo());
    const unlockArgs = ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE'];
    const setColdStart = () => {
      invokeRhachetCliBinary({
        args: ['keyrack', 'relock'],
        cwd: repo.path,
        env: asEnvExportCounted({ home: repo.path }),
      });
      rmSync(cacheDirOf(repo.path), { recursive: true, force: true });
      rmSync(`${repo.path}/.mock-aws-export-calls`, { force: true });
    };

    when('[t0] three unlocks of one profile run at once', () => {
      // .note = the results sit under a key, since useBeforeAll hands back an object proxy
      const burst = useBeforeAll(async () => {
        setColdStart();
        const results = await Promise.all(
          [0, 1, 2].map(() =>
            invokeRhachetCliBinaryAsync({
              args: unlockArgs,
              cwd: repo.path,
              // a 4s export outlasts the spread of three cli startups, so the peers wait on it
              env: { ...asEnvExportCounted({ home: repo.path }), MOCK_AWS_EXPORT_SLEEP: '4' },
            }),
          ),
        );
        return { results };
      });

      then('all three exit 0', () => {
        expect(burst.results.map((result) => result.status)).toEqual([0, 0, 0]);
      });

      then('the aws cli exported once across all three', () => {
        expect(getAwsExportCallCount({ home: repo.path })).toEqual(1);
      });

      then('a wait notice, if any, is on stderr, never stdout', () => {
        for (const result of burst.results) {
          expect(result.stdout).not.toContain('another process exports aws credentials');
          expect(result.stdout + result.stderr).not.toContain('MockSecretAccessKey');
          expect(result.stdout + result.stderr).not.toContain('AKIA_MOCK_ACCESS_KEY_123');
        }
      });

      then('a peer that waits prints the one wait notice on stderr', () => {
        const notices = burst.results
          .map((result) => result.stderr)
          .filter((stderr) => stderr.includes('another process exports aws credentials'));
        expect(notices.length).toBeGreaterThanOrEqual(1);
        for (const notice of notices)
          expect(notice).toContain(
            "ℹ another process exports aws credentials for profile testorg.dev; this one will wait for it, up to 5 minutes (if the other process was killed, the wait ends on its own within 3 minutes)",
          );
      });

      then('the distinct stdout and stderr across the burst match snapshot', () => {
        // .note = which caller exports varies run to run, so the set of distinct outputs is pinned
        expect({
          stdouts: [
            ...new Set(
              burst.results.map((result) =>
                maskKeyrackGrantVolatiles({ stdout: asSnapshotSafe(result.stdout) }),
              ),
            ),
          ].sort(),
          // .note = only non-empty stderrs: each unlock asks more than once, so whether any caller
          //   stays silent turns on the race; the notice text is what a human reads
          stderrsDistinct: [
            ...new Set(
              burst.results
                .map((result) => asSnapshotSafe(result.stderr))
                .filter((stderr) => stderr !== ''),
            ),
          ].sort(),
        }).toMatchSnapshot();
      });
    });

    when('[t1] the aws cli fails the export', () => {
      const result = useBeforeAll(async () => {
        setColdStart();
        return invokeRhachetCliBinary({
          args: unlockArgs,
          cwd: repo.path,
          env: asEnvExportCounted({ home: repo.path, mode: 'fail' }),
          logOnError: false,
        });
      });

      then('it exits 1, a malfunction a retry may cure', () => {
        expect(result.status).toEqual(1);
      });

      then('the row names the cli fault and the retry, never a value', () => {
        const output = result.stdout + result.stderr;
        expect(output).toContain('aws configure export-credentials failed');
        expect(output).toContain('— retry: rhx keyrack unlock');
        expect(output).not.toContain('MockSecretAccessKey');
          expect(output).not.toContain('AKIA_MOCK_ACCESS_KEY_123');
      });

      then('no export is cached', () => {
        const dir = cacheDirOf(repo.path);
        const files = existsSync(dir)
          ? readdirSync(dir).filter((name) => name.endsWith('.json'))
          : [];
        expect(files).toEqual([]);
      });

      then('stdout and stderr match snapshot', () => {
        expect({
          stdout: asSnapshotSafe(result.stdout),
          stderr: asSnapshotSafe(result.stderr),
        }).toMatchSnapshot();
      });
    });

    when('[t2] a file sits at the cache dir path', () => {
      const result = useBeforeAll(async () => {
        setColdStart();
        mkdirSync(`${repo.path}/.rhachet/keyrack/cache`, { recursive: true });
        writeFileSync(cacheDirOf(repo.path), 'not a dir', 'utf-8');
        return invokeRhachetCliBinary({
          args: unlockArgs,
          cwd: repo.path,
          env: asEnvExportCounted({ home: repo.path }),
          logOnError: false,
        });
      });
      afterAll(() => rmSync(cacheDirOf(repo.path), { force: true }));

      then('it exits 2, a constraint the human fixes', () => {
        expect(result.status).toEqual(2);
      });

      then('the row names the path and the move that cures it, never a retry', () => {
        const output = result.stdout + result.stderr;
        expect(output).toContain('a file blocks the aws export cache dir');
        expect(output).toContain('— fix: move aside the file at');
        expect(output).not.toContain('readable and writable');
        expect(output).toContain('.rhachet/keyrack/cache/aws.export');
        expect(output).not.toContain('— retry');
      });

      then('the aws cli ran no export', () => {
        expect(getAwsExportCallCount({ home: repo.path })).toEqual(0);
      });

      then('stdout and stderr match snapshot', () => {
        expect({
          stdout: asSnapshotSafe(result.stdout),
          stderr: asSnapshotSafe(result.stderr),
        }).toMatchSnapshot();
      });
    });

    // .note = the title says "offset form", never the literal offset: the snap name carries it, and the
    //         commit hook reads a literal offset as a clock time
    when('[t3] the credentials expire in 20 minutes, in the utc offset form the real cli prints', () => {
      // .note = the grant follows the creds' own expiry, as it did on main for the `…Z` form; the
      //         `+00:00` form once fell to a flat 55 min (fulcrum F17)
      const result = useBeforeAll(async () => {
        setColdStart();
        const expiration = new Date(Date.now() + 20 * 60 * 1000)
          .toISOString()
          .replace(/\.\d{3}Z$/, '+00:00');
        return invokeRhachetCliBinary({
          args: unlockArgs,
          cwd: repo.path,
          env: {
            ...asEnvExportCounted({ home: repo.path }),
            MOCK_AWS_EXPORT_EXPIRATION: expiration,
          },
        });
      });

      then('it exits 0', () => {
        expect(result.status).toEqual(0);
      });

      then('the grant expires with the creds, in about 20 minutes', () => {
        expect(result.stdout).toMatch(/expires in: (19|20)m/);
      });

      then('the unlock row matches snapshot, the minute count pinned to ~20m', () => {
        // .note = the minute count ticks 19 or 20 run to run; the snap shows it as `~20m`
        const stdout = asSnapshotSafe(result.stdout).replace(/expires in: (19|20)m/, 'expires in: ~20m');
        expect(stdout).toContain('expires in: ~20m');
        expect(maskKeyrackGrantVolatiles({ stdout })).toMatchSnapshot();
      });
    });
  });

  given('[case38] keyrack set at a profile with no sso config', () => {
    // .what = set an aws.config key whose profile holds static config, no sso_session
    // .why = a re-login cannot cure a profile with no sso config; the caller is told to pick an
    //   sso profile or os.direct, never sent to `aws sso login`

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

      // a profile with static config only: no sso_session, no sso_start_url
      const awsDir = `${r.path}/.aws`;
      mkdirSync(awsDir, { recursive: true });
      writeFileSync(
        `${awsDir}/config`,
        ['[profile testorg.static]', 'region = us-east-1', ''].join('\n'),
        'utf-8',
      );

      return r;
    });

    when('[t0] keyrack set --vault aws.config --exid testorg.static', () => {
      const result = useBeforeAll(async () =>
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
            'testorg.static',
          ],
          cwd: repo.path,
          env: {
            ...envIsolated(repo.path),
            PATH: `${MOCK_AWS_CLI_DIR}:${process.env.PATH}`,
            // .note = the real sdk check runs: it reads the profile from HOME's aws config and
            //   refuses a profile with no sso config before any network call
            AWS_SDK_MOCK: undefined,
            AWS_CONFIG_FILE: undefined,
            AWS_SHARED_CREDENTIALS_FILE: undefined,
          },
        }),
      );

      then('it exits 2, a constraint the caller fixes', () => {
        expect(result.status).toEqual(2);
      });

      then('the output names the profile as no sso profile', () => {
        expect(result.stdout + result.stderr).toContain(
          'aws profile is not an sso profile; the aws.config vault needs one',
        );
      });

      then('the output names the cure, an sso profile or os.direct', () => {
        expect(result.stdout + result.stderr).toContain('os.direct');
      });

      then('the output never sends the caller to aws sso login', () => {
        expect(result.stdout + result.stderr).not.toContain('aws sso login');
      });

      then('stdout and stderr match snapshot', () => {
        expect({
          stdout: asSnapshotSafe(result.stdout),
          stderr: asSnapshotSafe(result.stderr),
        }).toMatchSnapshot();
      });
    });
  });

  given('[case39] a cached export that no longer fits, via rhx keyrack unlock (ehmpathy/rhachet#656)', () => {
    // .what = the cache serves an export only while it has life left past the margin, and only to
    //         the profile config it was exported under (catalog cases 3 and 8)
    // .note = the daemon is killed between the two unlocks of a `when`, so the second meets the vault
    //         and its cache, never a grant the daemon still holds

    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => genAwsExportRepo());
    const unlockArgs = ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE'];
    const setColdStart = () => {
      killKeyrackDaemonForTests({ owner: null });
      rmSync(cacheDirOf(repo.path), { recursive: true, force: true });
      rmSync(`${repo.path}/.mock-aws-export-calls`, { force: true });
    };
    const asExpirationIn = (input: { minutes: number }): string =>
      new Date(Date.now() + input.minutes * 60 * 1000)
        .toISOString()
        .replace(/\.\d{3}Z$/, 'Z');

    /**
     * .what = two unlocks of one profile, the daemon killed between them, with a hook between
     * .why = each `when` varies only what changes between the two unlocks
     */
    const unlockTwice = async (input: {
      env: Record<string, string | undefined>;
      between: () => void;
    }) => {
      const first = invokeRhachetCliBinary({ args: unlockArgs, cwd: repo.path, env: input.env });
      const countAfterFirst = getAwsExportCallCount({ home: repo.path });
      killKeyrackDaemonForTests({ owner: null });
      input.between();
      const second = invokeRhachetCliBinary({ args: unlockArgs, cwd: repo.path, env: input.env });
      return {
        first,
        second,
        countAfterFirst,
        count: getAwsExportCallCount({ home: repo.path }),
      };
    };

    when('[t0] the cached credentials expire in 10 minutes, inside the 15 minute margin', () => {
      const results = useBeforeAll(async () => {
        setColdStart();
        return unlockTwice({
          env: {
            ...asEnvExportCounted({ home: repo.path }),
            MOCK_AWS_EXPORT_EXPIRATION: asExpirationIn({ minutes: 10 }),
          },
          between: () => undefined,
        });
      });

      then('both unlocks exit 0', () => {
        expect(results.first.status).toEqual(0);
        expect(results.second.status).toEqual(0);
      });

      then('the second unlock exports anew, since the cached credentials near their expiry', () => {
        // .note = an unlock asks for the export more than once, and an export inside the margin is
        //   never served from the cache, so each ask exports; the claim is that the second unlock does
        expect(results.countAfterFirst).toBeGreaterThanOrEqual(1);
        expect(results.count).toBeGreaterThan(results.countAfterFirst);
      });
    });

    when('[t1] the cached credentials expire in 20 minutes, past the margin', () => {
      const results = useBeforeAll(async () => {
        setColdStart();
        return unlockTwice({
          env: {
            ...asEnvExportCounted({ home: repo.path }),
            MOCK_AWS_EXPORT_EXPIRATION: asExpirationIn({ minutes: 20 }),
          },
          between: () => undefined,
        });
      });

      then('both unlocks exit 0', () => {
        expect(results.first.status).toEqual(0);
        expect(results.second.status).toEqual(0);
      });

      then('the second unlock reads the cache and exports none', () => {
        expect(results.countAfterFirst).toEqual(1);
        expect(results.count).toEqual(1);
      });
    });

    when('[t2] the profile config changes between the two unlocks', () => {
      const results = useBeforeAll(async () => {
        setColdStart();
        const configPath = `${repo.path}/.aws/config`;
        return unlockTwice({
          env: asEnvExportCounted({ home: repo.path }),
          between: () =>
            writeFileSync(
              configPath,
              readFileSync(configPath, 'utf-8').replace(
                'sso_role_name = AdministratorAccess',
                'sso_role_name = AdministratorAccess\nregion = us-east-1',
              ),
              'utf-8',
            ),
        });
      });

      then('both unlocks exit 0', () => {
        expect(results.first.status).toEqual(0);
        expect(results.second.status).toEqual(0);
      });

      then('the second unlock exports anew, since the cache keys on the config it was exported under', () => {
        expect(results.countAfterFirst).toEqual(1);
        expect(results.count).toEqual(2);
      });
    });
  });

  /**
   * .what = a first unlock that detaches, then a re-run once the ask interval passed, against a
   *         stub that gives the re-run's one ask the answer named
   * .why = each frame a re-run can render (the same code, or a fresh one after the prior ended) is
   *        a contract a human reads in `unlock`, so each is snapped as `unlock` prints it
   */
  const useRerunAfterAnswer = (input: {
    answer: AwsSsoOidcStubTokenAnswer;
    expiresIn?: IsoDuration;
  }) => {
    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => genRepoWithSsoKey());
    const stub = useOidcStub({
      stateFile: () => `${repo.path}/.mock-aws-stages`,
      expiresIn: input.expiresIn,
    });
    const envUnlock = () => ({
      ...envWithOidcStub({ home: repo.path, stub }),
      MOCK_AWS_IDENTITY_STAGES: 'invalid,alice',
      MOCK_AWS_STATE_FILE: `${repo.path}/.mock-aws-stages`,
    });

    const result = useBeforeAll(async () => {
      const args = ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE'];
      await invokeRhachetCliBinaryAsync({ args, cwd: repo.path, env: envUnlock() });
      // the re-run waits out the ask interval, so its one ask is due
      await new Promise((done) => setTimeout(done, 1_100));
      stub.setTokenAnswers({ answers: [input.answer] });
      const callsBefore = stub.calls.length;
      const rerun = await invokeRhachetCliBinaryAsync({ args, cwd: repo.path, env: envUnlock() });
      return {
        ...rerun,
        paths: Array.from(stub.calls.slice(callsBefore), (call) => call.path),
      };
    });

    // a code minted seconds before counts down by the second, so its time left is masked
    const asRerunSnapshotSafe = (text: string): string =>
      asHostSnapshotSafe(text).replace(
        /within (?:\d+m )?\d+s$/gm,
        'within __TIME_LEFT__',
      );
    return { stub, result, asRerunSnapshotSafe };
  };

  given('[case40] a re-run before the sponsor approves', () => {
    // .why = frame 2: the re-run asks aws once, and shows the same code, with no fresh login
    const { stub, result, asRerunSnapshotSafe } = useRerunAfterAnswer({ answer: 'unapproved' });

    when('[t0] keyrack unlock re-runs, and aws says not yet', () => {
      then('it asks aws once, and starts no fresh login', () => {
        expect(result.paths).toEqual(['/token']);
      });

      then('it shows the same code, names no prior end, and exits 2 with the re-run', () => {
        expect(result.stdout).toContain(stub.sentinels.userCode);
        expect(result.stdout).not.toContain('the prior code');
        expect(result.stdout).toMatch(
          /└─ then, at \d{2}:\d{2} UTC, approved or not\n[^\n]*└─ rhx keyrack unlock --env test --key AWS_PROFILE\n/,
        );
        expect(result.status).toEqual(2);
      });

      then('no line overflows a terminal, save a url or a command alone on its line', () => {
        expect(
          getLinesOverTerminalWidth({ stdout: asRerunSnapshotSafe(result.stdout) }),
        ).toEqual([]);
      });

      then('stdout matches snapshot', () => {
        expect(asRerunSnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case41] a re-run after the sponsor declined the code', () => {
    const { stub, result, asRerunSnapshotSafe } = useRerunAfterAnswer({ answer: 'declined' });

    when('[t0] keyrack unlock re-runs, and aws says declined', () => {
      then('it says the sponsor declined, and a fresh code follows', () => {
        expect(result.stdout).toMatch(
          /✗ the sponsor declined the prior code\n[^\n]*└─ a fresh one follows\n/,
        );
        expect(result.paths).toEqual(['/token', '/client/register', '/device_authorization']);
        expect(result.stdout).toContain(stub.sentinels.userCode);
        expect(result.status).toEqual(2);
      });

      then('stdout matches snapshot', () => {
        expect(asRerunSnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case42] a re-run after aws forgot the client of the code', () => {
    const { result, asRerunSnapshotSafe } = useRerunAfterAnswer({ answer: 'unregistered' });

    when('[t0] keyrack unlock re-runs, and aws no longer knows the client', () => {
      then('it says so, registers a fresh client, and a fresh code follows', () => {
        expect(result.stdout).toMatch(
          /✗ aws no longer knows the client of the prior code\n[^\n]*└─ a fresh one follows\n/,
        );
        expect(result.paths).toEqual(['/token', '/client/register', '/device_authorization']);
        expect(result.status).toEqual(2);
      });

      then('stdout matches snapshot', () => {
        expect(asRerunSnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case50] a re-run after aws forgot the device code', () => {
    // .why = real aws answers a device code it does not know with `InvalidGrantException`; the
    //        re-run ends that code once, and a fresh one follows, never the same fault each re-run
    const { result, asRerunSnapshotSafe } = useRerunAfterAnswer({ answer: 'forgotten' });

    when('[t0] keyrack unlock re-runs, and aws no longer knows the code', () => {
      then('it says so, and a fresh code follows', () => {
        expect(result.stdout).toMatch(
          /✗ aws no longer knows the prior code\n[^\n]*└─ an approval of it is lost; a fresh one follows\n/,
        );
        expect(result.paths).toEqual(['/token', '/client/register', '/device_authorization']);
        expect(result.status).toEqual(2);
      });

      then('stdout matches snapshot', () => {
        expect(asRerunSnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case43] a re-run of a code with too little life left for one more re-run', () => {
    // a code that dies in 100s is inside its last 2 minutes from the start
    const { result, asRerunSnapshotSafe } = useRerunAfterAnswer({
      answer: 'unapproved',
      expiresIn: { seconds: 100 },
    });

    when('[t0] keyrack unlock re-runs, and aws says not yet', () => {
      then('it says the prior code ends too soon, and a fresh code follows', () => {
        expect(result.stdout).toContain('✗ the prior code ends in under 2m, not yet approved');
        expect(result.paths).toEqual(['/token', '/client/register', '/device_authorization']);
        expect(result.status).toEqual(2);
      });

      then('no line overflows a terminal, save a url or a command alone on its line', () => {
        expect(
          getLinesOverTerminalWidth({ stdout: asRerunSnapshotSafe(result.stdout) }),
        ).toEqual([]);
      });

      then('stdout matches snapshot', () => {
        expect(asRerunSnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case44] unlock where the sso login dir is open to other users', () => {
    // .why = frame 6: keyrack will not trust a record dir another user could write in, and says
    //        how to clear it, before it asks aws aught
    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => genRepoWithSsoKey());
    const stub = useOidcStub({ stateFile: () => `${repo.path}/.mock-aws-stages` });

    const result = useBeforeAll(async () => {
      // this case's own runtime dir, whose login dir a prior hand left at 0755
      const runtimeDir = genKeyrackRuntimeDir({ dir: repo.path });
      const loginDir = `${runtimeDir}/keyrack.sso-login.${process.getuid?.()}`;
      mkdirSync(loginDir, { recursive: true });
      chmodSync(loginDir, 0o755);
      const unlocked = await invokeRhachetCliBinaryAsync({
        args: ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE'],
        cwd: repo.path,
        env: {
          ...envWithOidcStub({ home: repo.path, stub }),
          XDG_RUNTIME_DIR: runtimeDir,
          MOCK_AWS_IDENTITY_STAGES: 'invalid,alice',
          MOCK_AWS_STATE_FILE: `${repo.path}/.mock-aws-stages`,
        },
      });
      chmodSync(loginDir, 0o700);
      // the runtime dir and the uid vary per box
      const asSafe = (text: string): string =>
        asHostSnapshotSafe(text)
          .split(runtimeDir)
          .join('__RUNTIME_DIR__')
          .replace(/keyrack\.sso-login\.\d+(?=\/|;|"|\s|$)/gm, 'keyrack.sso-login.__UID__')
          .replace(/"(uid|owner)": \d+/g, '"$1": "__UID__"');
      return { ...unlocked, calls: stub.calls.length, asSafe };
    });

    when('[t0] keyrack unlock', () => {
      then('it refuses as a constraint, and asks aws naught', () => {
        expect(result.status).toEqual(2);
        expect(result.calls).toEqual(0);
      });

      then('it names the dir, and how to clear it', () => {
        const output = result.stdout + result.stderr;
        expect(output).toContain("the sso login dir is not this user's own");
        expect(output).toContain('delete the dir');
        expect(output).not.toContain('rm -r');
      });

      then('no line of the login tree overflows a terminal', () => {
        // .note = the summary tree after it joins each error's hint onto its tip line, on every
        //         command; that render is out of this login's reach
        const [loginTree] = result.stdout.split('\n🔓 keyrack unlock\n');
        expect(
          getLinesOverTerminalWidth({ stdout: result.asSafe(loginTree ?? '') }),
        ).toEqual([]);
      });

      then('output matches snapshot', () => {
        expect({
          stdout: result.asSafe(result.stdout),
          stderr: result.asSafe(result.stderr),
        }).toMatchSnapshot();
      });
    });
  });

  /**
   * .what = an unlock whose device login meets a fault, as a human reads it in `unlock`
   * .why = each fault frame is a contract: it must name who fixes it, and how, at the cli grain
   *
   * .note = `before` sets the fault up: a first run that fails at its start, or a first run that
   *         detaches, then the fault set, then a re-run that meets it
   */
  const useUnlockThatMeetsAFault = (input: {
    fault:
      | { at: 'start'; answer: AwsSsoOidcStubAskAnswer }
      | { at: 'redeem'; answer: AwsSsoOidcStubTokenAnswer }
      | { at: 'token-write' };
  }) => {
    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => genRepoWithSsoKey());
    const stub = useOidcStub({ stateFile: () => `${repo.path}/.mock-aws-stages` });
    const envUnlock = () => ({
      ...envWithOidcStub({ home: repo.path, stub }),
      MOCK_AWS_IDENTITY_STAGES: 'invalid,alice',
      MOCK_AWS_STATE_FILE: `${repo.path}/.mock-aws-stages`,
    });
    const args = ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE'];

    const result = useBeforeAll(async () => {
      // a fault at the start meets the first run
      if (input.fault.at === 'start') {
        stub.setAskAnswers({ register: 'ok', start: input.fault.answer });
        const callsBefore = stub.calls.length;
        const first = await invokeRhachetCliBinaryAsync({ args, cwd: repo.path, env: envUnlock() });
        return { ...first, paths: Array.from(stub.calls.slice(callsBefore), (call) => call.path) };
      }

      // a fault at the redeem meets the re-run, after a first run that detached
      await invokeRhachetCliBinaryAsync({ args, cwd: repo.path, env: envUnlock() });
      const cacheDir = `${repo.path}/.aws/sso/cache`;
      if (input.fault.at === 'redeem') stub.setTokenAnswers({ answers: [input.fault.answer] });
      if (input.fault.at === 'token-write') {
        stub.setTokenAnswers({ answers: [TOKEN_APPROVED] });
        mkdirSync(cacheDir, { recursive: true });
        chmodSync(cacheDir, 0o500);
      }
      const callsBefore = stub.calls.length;
      const rerun = await invokeRhachetCliBinaryAsync({ args, cwd: repo.path, env: envUnlock() });
      if (input.fault.at === 'token-write') chmodSync(cacheDir, 0o700);
      return { ...rerun, paths: Array.from(stub.calls.slice(callsBefore), (call) => call.path) };
    });

    // the temp repo, the stub's port, the uid, and a raw stack's host paths vary per run and per box
    const asFaultSnapshotSafe = (text: string): string =>
      asHostSnapshotSafe(text.split(repo.path).join('__REPO__'))
        .replace(/"stack": "(?:[^"\\]|\\.)*"/g, '"stack": "__STACK__"')
        .replace(/127\.0\.0\.1:\d+/g, '127.0.0.1:__PORT__')
        .replace(/keyrack\.sso-login\.\d+(?=\/|;|"|\s|$)/gm, 'keyrack.sso-login.__UID__')
        .replace(/keyrack\.sso-login\.[0-9a-f]{16}\./g, 'keyrack.sso-login.__HASH__.');

    // the summary tree after the login joins each error's hint onto its tip line (F4)
    const asLoginTree = (text: string): string => text.split('\n🔓 keyrack unlock\n')[0] ?? '';

    return { repo, stub, result, asFaultSnapshotSafe, asLoginTree };
  };

  given('[case45] a re-run where aws cannot be reached to redeem the code', () => {
    const { stub, result, asFaultSnapshotSafe, asLoginTree } = useUnlockThatMeetsAFault({
      fault: { at: 'redeem', answer: 'faulted' },
    });

    when('[t0] keyrack unlock re-runs', () => {
      then('it fails as a malfunction a re-run may cure, and says the same code stays good', () => {
        const output = result.stdout + result.stderr;
        expect(result.status).toEqual(1);
        expect(output).toContain('aws sso could not be reached to redeem the device code');
        expect(output).toContain('if it recurs, check the network to aws');
        expect(output).toContain('the same code stays good until it expires');
        expect(output).not.toContain(stub.sentinels.deviceCode);
        expect(output).not.toContain(stub.sentinels.clientSecret);
      });

      then('no line of the login tree overflows a terminal', () => {
        expect(
          getLinesOverTerminalWidth({ stdout: asFaultSnapshotSafe(asLoginTree(result.stdout)) }),
        ).toEqual([]);
      });

      then('output matches snapshot', () => {
        expect({
          stdout: asFaultSnapshotSafe(result.stdout),
          stderr: asFaultSnapshotSafe(result.stderr),
        }).toMatchSnapshot();
      });
    });
  });

  given('[case46] a first unlock where aws throttles the start of the login', () => {
    const { result, asFaultSnapshotSafe, asLoginTree } = useUnlockThatMeetsAFault({
      fault: { at: 'start', answer: 'throttled' },
    });

    when('[t0] keyrack unlock', () => {
      then('it fails as a malfunction a re-run may cure, never as a fault of the profile', () => {
        const output = result.stdout + result.stderr;
        expect(result.status).toEqual(1);
        expect(output).toContain('aws sso throttled the start of a device login');
        expect(output).toContain('if it recurs, wait a minute before the next re-run');
        expect(result.paths).toEqual(['/client/register', '/device_authorization']);
      });

      then('no line of the login tree overflows a terminal', () => {
        expect(
          getLinesOverTerminalWidth({ stdout: asFaultSnapshotSafe(asLoginTree(result.stdout)) }),
        ).toEqual([]);
      });

      then('output matches snapshot', () => {
        expect({
          stdout: asFaultSnapshotSafe(result.stdout),
          stderr: asFaultSnapshotSafe(result.stderr),
        }).toMatchSnapshot();
      });
    });
  });

  given('[case47] a first unlock where aws refuses the start of the login', () => {
    const { result, asFaultSnapshotSafe, asLoginTree } = useUnlockThatMeetsAFault({
      fault: { at: 'start', answer: 'refused' },
    });

    when('[t0] keyrack unlock', () => {
      then('it refuses as a constraint that names the profile keys to check', () => {
        const output = result.stdout + result.stderr;
        expect(result.status).toEqual(2);
        expect(output).toContain('check the sso_start_url and sso_region of the profile');
      });

      then('no line of the login tree overflows a terminal', () => {
        expect(
          getLinesOverTerminalWidth({ stdout: asFaultSnapshotSafe(asLoginTree(result.stdout)) }),
        ).toEqual([]);
      });

      then('output matches snapshot', () => {
        expect({
          stdout: asFaultSnapshotSafe(result.stdout),
          stderr: asFaultSnapshotSafe(result.stderr),
        }).toMatchSnapshot();
      });
    });
  });

  given('[case48] a re-run, approved, where the token file cannot be written', () => {
    const { stub, result, asFaultSnapshotSafe, asLoginTree } = useUnlockThatMeetsAFault({
      fault: { at: 'token-write' },
    });

    when('[t0] keyrack unlock re-runs', () => {
      then('it names the path, and says the sponsor must approve a fresh code', () => {
        const output = result.stdout + result.stderr;
        expect(result.status).not.toEqual(0);
        expect(output).toContain('.aws/sso/cache');
        expect(output).not.toContain('stub-access-token-sentinel');
        expect(output).not.toContain(stub.sentinels.clientSecret);
      });

      then('no line of the login tree overflows a terminal', () => {
        expect(
          getLinesOverTerminalWidth({ stdout: asFaultSnapshotSafe(asLoginTree(result.stdout)) }),
        ).toEqual([]);
      });

      then('output matches snapshot', () => {
        expect({
          stdout: asFaultSnapshotSafe(result.stdout),
          stderr: asFaultSnapshotSafe(result.stderr),
        }).toMatchSnapshot();
      });
    });
  });

  given('[case49] a re-run where aws refuses the scopes of the login', () => {
    const { stub, result, asFaultSnapshotSafe, asLoginTree } = useUnlockThatMeetsAFault({
      fault: { at: 'redeem', answer: 'scoped' },
    });

    when('[t0] keyrack unlock re-runs', () => {
      then('it refuses as a constraint that names the profile key to check, and no secret prints', () => {
        const output = result.stdout + result.stderr;
        expect(result.status).toEqual(2);
        expect(output).toContain('aws sso refused the scopes of the device login');
        expect(output).toContain('sso_registration_scopes');
        expect(output).not.toContain('__STACK__');
        expect(output).not.toContain(stub.sentinels.deviceCode);
        expect(output).not.toContain(stub.sentinels.clientSecret);
      });

      then('no line of the login tree overflows a terminal', () => {
        expect(
          getLinesOverTerminalWidth({ stdout: asFaultSnapshotSafe(asLoginTree(result.stdout)) }),
        ).toEqual([]);
      });

      then('output matches snapshot', () => {
        expect({
          stdout: asFaultSnapshotSafe(result.stdout),
          stderr: asFaultSnapshotSafe(result.stderr),
        }).toMatchSnapshot();
      });
    });
  });

  given('[case51] a re-run where aws refuses the redeem as malformed', () => {
    const { stub, result, asFaultSnapshotSafe, asLoginTree } = useUnlockThatMeetsAFault({
      fault: { at: 'redeem', answer: 'malformed' },
    });

    when('[t0] keyrack unlock re-runs', () => {
      then('it fails as a malfunction with a tip to report it, and no secret prints', () => {
        const output = result.stdout + result.stderr;
        expect(result.status).toEqual(1);
        expect(output).toContain('aws sso refused the redeem as malformed');
        expect(output).toContain('report it as a keyrack defect');
        expect(output).not.toContain('__STACK__');
        expect(output).not.toContain(stub.sentinels.deviceCode);
        expect(output).not.toContain(stub.sentinels.clientSecret);
      });

      then('no line of the login tree overflows a terminal', () => {
        expect(
          getLinesOverTerminalWidth({ stdout: asFaultSnapshotSafe(asLoginTree(result.stdout)) }),
        ).toEqual([]);
      });

      then('output matches snapshot', () => {
        expect({
          stdout: asFaultSnapshotSafe(result.stdout),
          stderr: asFaultSnapshotSafe(result.stderr),
        }).toMatchSnapshot();
      });
    });
  });

  given('[case52] guided set at a terminal on a headless box, approved while the wizard waits', () => {
    // .why = a human who sets a profile over ssh meets keyrack's own device-code login inside the
    //        wizard: the code renders, the wizard waits for the approval, and one run ends set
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
      // a portal is known, but no token is cached: the wizard must log in to list accounts
      mkdirSync(`${r.path}/.aws`, { recursive: true });
      writeFileSync(
        `${r.path}/.aws/config`,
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
        ].join('\n'),
        'utf-8',
      );
      return r;
    });
    const stub = useOidcStub({ stateFile: () => `${repo.path}/.mock-aws-stages` });

    const result = useBeforeAll(async () => {
      // the sponsor approves on the second ask, while the wizard waits at the terminal
      stub.setTokenAnswers({ answers: ['unapproved', TOKEN_APPROVED] });
      return spawnAsync({
        command: 'node',
        args: [
          PTY_WITH_ANSWERS,
          `${RHACHET_BIN} keyrack set --key AWS_PROFILE --env test --vault aws.config`,
          'choice',
          '1', '1', '1', '',
        ],
        cwd: repo.path,
        env: {
          ...process.env,
          ...envWithOidcStub({ home: repo.path, stub }),
          MOCK_AWS_IDENTITY_STAGES: 'invalid,alice',
          MOCK_AWS_STATE_FILE: `${repo.path}/.mock-aws-stages`,
        },
        timeout: { seconds: 90 },
      });
    });

    when('[t0] keyrack set --vault aws.config via the guided wizard, over a pseudo-tty', () => {
      then('the device code renders for the human', () => {
        expect(result.stdout).toContain(stub.sentinels.userCode);
      });

      then('the wizard waits for each approval, so no re-run is asked', () => {
        expect(result.stdout).not.toMatch(/└─ then(, at [^\n]*)?\r?\n[^\n]*└─ rhx keyrack/);
        // the portal login is asked twice, then approved; the profile's login, which main's wizard
        // has always run second, is approved on its first ask
        const asks = Array.from(
          stub.calls.filter((call) => call.path === '/token'),
          (call) => call.body.deviceCode,
        );
        expect(asks).toEqual([
          stub.sentinels.deviceCode,
          stub.sentinels.deviceCode,
          `${stub.sentinels.deviceCode}-2`,
        ]);
      });

      then('the one run ends with the profile set, exit 0', () => {
        expect(result.stdout).toContain('what should we call it');
        expect(readFileSync(`${repo.path}/.aws/config`, 'utf-8')).toContain(
          '[profile testorg.dev]',
        );
        expect(result.status).toEqual(0);
      });

      then('no secret of the login prints', () => {
        expect(result.stdout).not.toContain(stub.sentinels.deviceCode);
        expect(result.stdout).not.toContain(stub.sentinels.clientSecret);
      });

      then('stdout matches snapshot', () => {
        expect(
          asPtySnapshotSafe(result.stdout).replace(/\(pid: \d+\)/g, '(pid: $PID)'),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case53] two re-runs at once, after the sponsor approves the one code', () => {
    // .why = two robots that re-run at the same instant must both end unlocked: one redeems the
    //        code under the record's claim, the other finds the session live, and no one meets a
    //        refusal of a code already redeemed
    beforeAll(() => killKeyrackDaemonForTests({ owner: null }));
    afterAll(() => killKeyrackDaemonForTests({ owner: null }));

    const repo = useBeforeAll(async () => genRepoWithSsoKey());
    const stub = useOidcStub({ stateFile: () => `${repo.path}/.mock-aws-stages` });
    const envUnlock = () => ({
      ...envWithOidcStub({ home: repo.path, stub }),
      MOCK_AWS_IDENTITY_STAGES: 'invalid,alice',
      MOCK_AWS_STATE_FILE: `${repo.path}/.mock-aws-stages`,
    });

    const results = useBeforeAll(async () => {
      const first = await invokeRhachetCliBinaryAsync({
        args: ['keyrack', 'unlock', '--env', 'test', '--key', 'AWS_PROFILE'],
        cwd: repo.path,
        env: envUnlock(),
      });

      // the sponsor approves; both re-runs wait out the ask interval, as aws asks of a poller
      stub.setTokenAnswers({ answers: [TOKEN_APPROVED] });
      await new Promise((done) => setTimeout(done, 1_100));
      const asksBefore = stub.calls.filter((call) => call.path === '/token').length;
      const invoke = () =>
        invokeRhachetCliBinaryAsync({
          args: getRerunArgsFromStdout(first),
          cwd: repo.path,
          env: envUnlock(),
        });
      const racers = await Promise.all([invoke(), invoke()]);
      const asksAfter = stub.calls.filter((call) => call.path === '/token').length;
      return { first, racers, redeems: asksAfter - asksBefore };
    });

    when('[t0] both re-runs run at once', () => {
      then('the first run exited 2 with the one code', () => {
        expect(results.first.status).toEqual(2);
        expect(results.first.stdout).toContain(stub.sentinels.userCode);
      });

      then('each re-run ends unlocked, and neither is refused', () => {
        for (const result of results.racers) {
          expect(result.stdout).toContain('testorg.test.AWS_PROFILE');
          expect(result.stdout).toContain('✓ authenticated as alice@example.com');
          expect(result.stdout).not.toContain('errored');
          expect(result.status).toEqual(0);
        }
      });

      then('aws is asked to redeem the code once, never twice', () => {
        expect(results.redeems).toEqual(1);
      });

      then('the device code and client secret appear in no output', () => {
        for (const result of results.racers) {
          const output = result.stdout + result.stderr;
          expect(output).not.toContain(stub.sentinels.deviceCode);
          expect(output).not.toContain(stub.sentinels.clientSecret);
        }
      });

      then('stdout of both re-runs matches snapshot', () => {
        // which re-run redeems first varies per run; the pair, sorted, does not. whether the
        // other reads the claim (and says it waits) is a race, so its wait line is dropped
        const REDEEM_WAIT_LINE = /[^\n]*⏳ waits on a peer's claim to redeem its code[^\n]*\r?\n/;
        const outputs = Array.from(results.racers, (result) =>
          asHostSnapshotSafe(result.stdout).replace(REDEEM_WAIT_LINE, ''),
        ).sort();
        expect(outputs).toMatchSnapshot();
      });
    });
  });
});
