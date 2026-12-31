import { ConstraintError } from 'helpful-errors';
import { now, subDuration } from 'iso-time';
import { genTempDir, getError, given, then, useThen, when } from 'test-fns';

import { asSnapshotSafe } from '@src/.test/infra/asSnapshotSafe';
import { daoAwsSsoLoginInflight } from '@src/access/daos/daoAwsSsoLoginInflight';
import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';

import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { hostname } from 'node:os';
import { join, resolve } from 'node:path';
import { invokeAwsSsoLogin } from './invokeAwsSsoLogin';
import { getOneAwsSsoLoginSlot } from './invokeAwsSsoLogin/getOneAwsSsoLoginSlot';
import { isPidAlive } from './invokeAwsSsoLogin/isPidAlive';

/**
 * .what = integration tests for the one shared aws sso login op
 * .why = a fake `aws` on PATH stands in for the real cli, so the real spawn, the real log
 *        file, and the real watch loop are what run — never a mock of child_process
 *
 * .note = each case constructs its own precondition: its own fake cli, its own runtime dir,
 *         and an env with no display and no ssh vars unless the case sets them. no case reads
 *         the host, so every case runs the same everywhere
 */

/** the device-code prose a current aws cli prints, with the autofill line in a later chunk */
const SCRIPT_DEVICE_CODE_SPLIT = [
  `printf 'Browser will not be automatically opened.\\nPlease visit the following URL:\\n\\nhttps://d-1.awsapps.com/start/#/device\\n\\nThen enter the code:\\n\\nBPPH-FGHL\\n\\n'`,
  'sleep 0.3',
  `printf 'Alternatively, you may visit the following URL which will autofill the code upon loading:\\nhttps://d-1.awsapps.com/start/#/device?user_code=BPPH-FGHL\\n'`,
  'sleep 0.5',
  `printf '\\nSuccessfully logged into Start URL: https://d-1.awsapps.com/start\\n'`,
].join('\n');

/** an older cli: plain url + code, never an autofill line */
const SCRIPT_DEVICE_CODE_LEGACY = [
  `printf 'Please visit the following URL:\\n\\nhttps://d-1.awsapps.com/start/#/device\\n\\nThen enter the code:\\n\\nWXYZ-ABCD\\n\\n'`,
  'sleep 1',
  `printf 'Successfully logged into Start URL: https://d-1.awsapps.com/start\\n'`,
].join('\n');

/** a device-code prompt, then a long wait for a human who has not approved */
const SCRIPT_DEVICE_CODE_UNAPPROVED = [
  `printf 'Please visit the following URL:\\n\\nhttps://d-1.awsapps.com/start/#/device\\n\\nThen enter the code:\\n\\nLONG-WAIT\\n\\n'`,
  `printf 'Alternatively, you may visit the following URL which will autofill the code upon loading:\\nhttps://d-1.awsapps.com/start/#/device?user_code=LONG-WAIT\\n'`,
  'sleep 30',
].join('\n');

/** a cli that rewords its prompt past what the scrape knows */
const SCRIPT_UNKNOWN_WORDS = [
  `printf 'Go to your portal and type the words QUIET-OWL there.\\n'`,
  'sleep 5',
  'exit 1',
].join('\n');

/** a cli that runs and says naught */
const SCRIPT_SILENT = 'sleep 30';

/** an aws cli older than the device-code flag */
const SCRIPT_OLD_CLI = [
  `printf '\\naws: error: Unknown options: --use-device-code, --no-browser\\n' 1>&2`,
  'exit 252',
].join('\n');

/** the default browser flow (pkce) */
const SCRIPT_BROWSER_FLOW = [
  `printf 'Attempting to automatically open the SSO authorization page in your default browser.\\nIf the browser does not open or you wish to use a different device to authorize this request, open the following URL:\\n\\nhttps://oidc.us-east-1.amazonaws.com/authorize?response_type=code&code_challenge_method=S256\\n\\n'`,
  'sleep 0.3',
  `printf 'Successfully logged into Start URL: https://d-1.awsapps.com/start\\n'`,
].join('\n');

/**
 * .what = a fake `aws` cli in its own temp dir, plus a runtime dir for the in-flight record
 * .why = the fake records each argv and each pid, so a case can count spawns and reap pollers
 */
const genFakeAwsCli = (input: { slug: string; script: string }) => {
  const dir = genTempDir({ slug: `invokeAwsSsoLogin-${input.slug}` });
  const binDir = join(dir, 'bin');
  const runtimeDir = join(dir, 'run');
  const argsPath = join(dir, 'args.log');
  const pidsPath = join(dir, 'pids.log');
  mkdirSync(binDir, { recursive: true });
  mkdirSync(runtimeDir, { recursive: true });
  writeFileSync(
    join(binDir, 'aws'),
    [
      '#!/usr/bin/env bash',
      `echo "$$" >> "${pidsPath}"`,
      `echo "$*" >> "${argsPath}"`,
      input.script,
    ].join('\n'),
    { mode: 0o755 },
  );
  return { dir, binDir, runtimeDir, argsPath, pidsPath };
};

/**
 * .what = read the argv lines the fake recorded, one per spawn
 */
const getArgvLines = (input: { argsPath: string }): string[] =>
  existsSync(input.argsPath)
    ? readFileSync(input.argsPath, 'utf-8').trim().split('\n').filter(Boolean)
    : [];

/**
 * .what = list the in-flight record + log files in a fake's runtime dir
 * .why = read the dir the scene pointed the op at, never the host's runtime dir
 */
const getInflightFiles = (input: { runtimeDir: string }): string[] => {
  const dir = getInflightDir(input);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((file) =>
    file.startsWith('keyrack.sso-login.'),
  );
};

/**
 * .what = the dir this user's login records and logs sit in, within a case's runtime dir
 * .why = the dao keeps them in a per-user dir, never loose in a shared temp dir
 */
const getInflightDir = (input: { runtimeDir: string }): string =>
  join(input.runtimeDir, `keyrack.sso-login.${process.getuid?.()}`);

/**
 * .what = list the in-flight records alone, without the poller logs
 * .why = a freed slot drops its record; its log stays for a peer watcher until the next spawn
 */
const getInflightRecords = (input: { runtimeDir: string }): string[] =>
  getInflightFiles(input).filter((file) => file.endsWith('.json'));

/**
 * .what = stop every poller a fake spawned
 * .why = a detached poller outlives the call by design; the suite must not leak it
 */
const killFakePollers = (input: { pidsPath: string }) => {
  if (!existsSync(input.pidsPath)) return;
  readFileSync(input.pidsPath, 'utf-8')
    .trim()
    .split('\n')
    .filter(Boolean)
    .forEach((pid) => {
      try {
        process.kill(Number(pid), 'SIGKILL');
      } catch (error) {
        // ESRCH = it already ended; any other fault means a poller leaked
        if (asErrnoCode({ error }) !== 'ESRCH') throw error;
      }
    });
};

/**
 * .what = mask the fake's temp dir, under both of its names, out of a refusal message
 * .why = a refusal quotes the paths it weighed; the snapshot must hold on any machine
 *
 * .note = the record key hashes the resolved config path, which lives in a per-run temp dir, so
 *         the key is masked too
 */
const asFakeSnapshotSafe = (input: { of: string; dir: string }): string =>
  asSnapshotSafe({
    of: input.of,
    masks: [
      { path: input.dir, into: '$FAKE_DIR' },
      { path: realpathSync(input.dir), into: '$FAKE_DIR' },
    ],
  })
    .replace(/keyrack\.sso-login\.[0-9a-f]{16}/g, 'keyrack.sso-login.$KEY')
    .replace(/keyrack\.sso-login\.\d+\//g, 'keyrack.sso-login.$UID/');

/**
 * .what = run a body with a chosen env, stdout tty flag, and a capture of console.log
 * .why = the op reads PATH, the runtime dir, the display vars, and stdout.isTTY at call time
 */
const withScene = async <T>(input: {
  path: string;
  runtimeDir: string;
  env?: Record<string, string>;
  isTTY: boolean;
  platform?: NodeJS.Platform;
  body: (scene: { lines: string[] }) => Promise<T>;
}): Promise<{ result: T | Error; lines: string[] }> => {
  const envBefore = { ...process.env };
  const isTTYBefore = process.stdout.isTTY;
  const platformBefore = process.platform;
  const lines: string[] = [];
  const logSpy = jest
    .spyOn(console, 'log')
    .mockImplementation((line: unknown) => {
      lines.push(String(line));
    });

  // construct the env: no display, no ssh, unless the case sets them
  [
    'DISPLAY',
    'WAYLAND_DISPLAY',
    'BROWSER',
    'SSH_CONNECTION',
    'SSH_TTY',
    'SESSIONNAME',
  ].forEach((key) => delete process.env[key]);
  process.env['PATH'] = input.path;
  process.env['XDG_RUNTIME_DIR'] = input.runtimeDir;

  // an absent aws config, unless the case sets one: the host's ~/.aws/config is never read
  process.env['AWS_CONFIG_FILE'] = join(input.runtimeDir, 'aws.config.absent');
  Object.assign(process.env, input.env ?? {});
  Object.defineProperty(process.stdout, 'isTTY', {
    value: input.isTTY,
    configurable: true,
  });

  // the platform is part of the precondition too: the flow choice reads it, so the host's never decides
  Object.defineProperty(process, 'platform', {
    value: input.platform ?? 'linux',
    configurable: true,
  });

  try {
    const result = await input.body({ lines }).catch((error: Error) => error);
    return { result, lines };
  } finally {
    logSpy.mockRestore();
    Object.defineProperty(process.stdout, 'isTTY', {
      value: isTTYBefore,
      configurable: true,
    });
    Object.defineProperty(process, 'platform', {
      value: platformBefore,
      configurable: true,
    });
    Object.keys(process.env).forEach((key) => delete process.env[key]);
    Object.assign(process.env, envBefore);
  }
};

const PATH_BASE = '/usr/bin:/bin';

describe('invokeAwsSsoLogin', () => {
  given(
    '[case1] a headless box, a live reader, the autofill line in a later chunk',
    () => {
      const fake = genFakeAwsCli({
        slug: 'split',
        script: SCRIPT_DEVICE_CODE_SPLIT,
      });
      afterAll(() => killFakePollers(fake));

      when('[t0] the login runs', () => {
        const run = useThen('it completes', async () =>
          withScene({
            path: `${fake.binDir}:${PATH_BASE}`,
            runtimeDir: fake.runtimeDir,
            isTTY: true,
            body: async () =>
              invokeAwsSsoLogin({ profileName: 'acme.prod', configFile: null }),
          }),
        );

        then('the status is approved', () => {
          expect(run.result).toMatchObject({ status: 'approved', exitCode: 0 });
        });

        then('the device-code flow ran, with no browser launch', () => {
          const [argv] = getArgvLines(fake);
          expect(argv).toEqual(
            'sso login --profile acme.prod --use-device-code --no-browser',
          );
        });

        then(
          'the 🔗 carries the autofill url, and renders exactly once',
          () => {
            const links = run.lines.filter((line) => line.includes('🔗'));
            expect(links).toHaveLength(1);
            expect(links[0]).toContain('?user_code=BPPH-FGHL');
          },
        );

        then('the code, the mode, and the box that asked all render', () => {
          const text = run.lines.join('\n');
          expect(text).toContain('🔑 BPPH-FGHL');
          expect(text).toContain('mode: device-code, no browser on this box');
          expect(text).toContain('(this box), just now');
          expect(text).toContain('└─ ✓ approved');
        });

        then('the in-flight record is gone once the login ends', () => {
          expect(getInflightRecords(fake)).toEqual([]);
        });
      });
    },
  );

  given('[case2] an older cli that never prints the autofill line', () => {
    const fake = genFakeAwsCli({
      slug: 'legacy',
      script: SCRIPT_DEVICE_CODE_LEGACY,
    });
    afterAll(() => killFakePollers(fake));

    when('[t0] the login runs', () => {
      const run = useThen('it completes', async () =>
        withScene({
          path: `${fake.binDir}:${PATH_BASE}`,
          runtimeDir: fake.runtimeDir,
          isTTY: true,
          body: async () =>
            invokeAwsSsoLogin({ profileName: 'acme.prod', configFile: null }),
        }),
      );

      then(
        'the plain url renders once, after the settle window gives up on autofill',
        () => {
          const links = run.lines.filter((line) => line.includes('🔗'));
          expect(links).toEqual([
            expect.stringContaining(
              '🔗 https://d-1.awsapps.com/start/#/device',
            ),
          ]);
          expect(run.lines.join('\n')).toContain('🔑 WXYZ-ABCD');
        },
      );

      then('the raw cli words do not also render', () => {
        expect(run.lines.join('\n')).not.toContain('Please visit');
      });
    });
  });

  given('[case3] a cli whose prompt the scrape does not know', () => {
    const fake = genFakeAwsCli({
      slug: 'unknown',
      script: SCRIPT_UNKNOWN_WORDS,
    });
    afterAll(() => killFakePollers(fake));

    when('[t0] the login runs', () => {
      const run = useThen('it ends', async () =>
        withScene({
          path: `${fake.binDir}:${PATH_BASE}`,
          runtimeDir: fake.runtimeDir,
          isTTY: true,
          body: async () =>
            invokeAwsSsoLogin({ profileName: 'acme.prod', configFile: null }),
        }),
      );

      then('the raw words pass through, never a silent hang', () => {
        expect(run.lines.join('\n')).toContain(
          'Go to your portal and type the words QUIET-OWL there.',
        );
      });

      then('a warn line says why, once, before the raw words', () => {
        const warn =
          '🟡 could not read the aws cli prompt; its raw words follow';
        const text = run.lines.join('\n');
        expect(text.split(warn).length - 1).toEqual(1);
        expect(text.indexOf(warn)).toBeLessThan(text.indexOf('QUIET-OWL'));
      });

      then('the raw passthrough tree is snapped', () => {
        expect(run.lines.join('\n')).toMatchSnapshot();
      });

      then('no structured 🔗 or 🔑 renders', () => {
        const text = run.lines.join('\n');
        expect(text).not.toContain('🔗');
        expect(text).not.toContain('🔑');
      });

      then('the status is failed, with the full output kept', () => {
        expect(run.result).toMatchObject({ status: 'failed', exitCode: 1 });
        expect((run.result as { output: string }).output).toContain(
          'QUIET-OWL',
        );
      });
    });
  });

  given('[case4b] a robot whose code is never approved', () => {
    const fake = genFakeAwsCli({
      slug: 'selfend',
      script: SCRIPT_DEVICE_CODE_UNAPPROVED,
    });
    afterAll(() => killFakePollers(fake));

    when('[t0] the login detaches, then its bound passes', () => {
      const run = useThen('the poller ends by itself', async () => {
        const result = await withScene({
          path: `${fake.binDir}:${PATH_BASE}`,
          runtimeDir: fake.runtimeDir,
          isTTY: false,
          body: async () =>
            invokeAwsSsoLogin(
              { profileName: 'acme.prod', configFile: null },
              { timeoutMs: 1_500 },
            ),
        });
        const [recordFile] = getInflightFiles(fake).filter((file) =>
          file.endsWith('.json'),
        );
        const record = JSON.parse(
          readFileSync(join(getInflightDir(fake), recordFile!), 'utf-8'),
        ) as { pid: number };
        const [cliPid] = readFileSync(fake.pidsPath, 'utf-8')
          .trim()
          .split('\n');
        const isAliveAtDetach = isPidAlive({ pid: record.pid });

        // no caller waits and no re-run comes; only the bound may end it
        await new Promise((accept) => setTimeout(accept, 3_500));
        return {
          ...result,
          isAliveAtDetach,
          isSupervisorAliveAfter: isPidAlive({ pid: record.pid }),
          isCliAliveAfter: isPidAlive({ pid: Number(cliPid) }),
        };
      });

      then('it detached with the poller alive', () => {
        expect(run.result).toMatchObject({ status: 'detached' });
        expect(run.isAliveAtDetach).toBe(true);
      });

      then('the aws cli poller ended at the bound', () => {
        expect(run.isCliAliveAfter).toBe(false);
      });

      then('the supervisor that ran it ended too, so naught is left', () => {
        expect(run.isSupervisorAliveAfter).toBe(false);
      });
    });
  });

  given('[case4] a headless box with no live reader (a robot)', () => {
    const fake = genFakeAwsCli({
      slug: 'detach',
      script: SCRIPT_DEVICE_CODE_UNAPPROVED,
    });
    afterAll(() => killFakePollers(fake));
    const scene = {
      path: `${fake.binDir}:${PATH_BASE}`,
      runtimeDir: fake.runtimeDir,
      isTTY: false,
    };

    when('[t0] the login runs', () => {
      const run = useThen('it returns at once', async () => {
        const startMs = Date.now();
        const result = await withScene({
          ...scene,
          body: async () =>
            invokeAwsSsoLogin({ profileName: 'acme.prod', configFile: null }),
        });
        return { ...result, elapsedMs: Date.now() - startMs };
      });

      then('the status is detached, well before the cli would end', () => {
        expect(run.result).toMatchObject({ status: 'detached' });
        expect(run.elapsedMs).toBeLessThan(10_000);
      });

      then(
        'the code renders, then the line that says keyrack will not block',
        () => {
          const text = run.lines.join('\n');
          expect(text).toContain('🔑 LONG-WAIT');
          expect(text).toContain(
            '└─ ✋ not yet approved — no live reader, so keyrack will not block',
          );
        },
      );

      then('the poller stays alive, named in the in-flight record', () => {
        const [recordFile] = getInflightFiles(fake).filter((file) =>
          file.endsWith('.json'),
        );
        const record = JSON.parse(
          readFileSync(join(getInflightDir(fake), recordFile!), 'utf-8'),
        );
        expect(() => process.kill(record.pid, 0)).not.toThrow();
      });
    });

    when('[t1] the login re-runs while the poller lives', () => {
      const run = useThen('it returns at once', async () =>
        withScene({
          ...scene,
          body: async () =>
            invokeAwsSsoLogin({ profileName: 'acme.prod', configFile: null }),
        }),
      );

      then('the same code re-renders', () => {
        expect(run.lines.join('\n')).toContain('🔑 LONG-WAIT');
      });

      then('no second poller was spawned', () => {
        expect(getArgvLines(fake)).toHaveLength(1);
      });
    });

    when('[t2] the poller ends unapproved, then the login re-runs', () => {
      const run = useThen('it mints a fresh code', async () => {
        killFakePollers(fake);
        await new Promise((accept) => setTimeout(accept, 200));
        return withScene({
          ...scene,
          body: async () =>
            invokeAwsSsoLogin({ profileName: 'acme.prod', configFile: null }),
        });
      });

      then('it says the prior code expired', () => {
        expect(run.lines.join('\n')).toContain(
          '✗ the prior code expired unapproved; a fresh one follows',
        );
      });

      then('a second poller was spawned', () => {
        expect(getArgvLines(fake)).toHaveLength(2);
      });

      then('the expired-then-fresh tree is snapped', () => {
        // the prompt names the box that asked; mask it, so the snapshot holds on any host
        expect(
          run.lines.join('\n').split(hostname()).join('<box>'),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case5] two keyrack processes race for one cold session', () => {
    const fake = genFakeAwsCli({
      slug: 'race',
      script: SCRIPT_DEVICE_CODE_UNAPPROVED,
    });
    afterAll(() => killFakePollers(fake));

    when('[t0] both run at once, with no live reader', () => {
      const run = useThen('both return', async () =>
        withScene({
          path: `${fake.binDir}:${PATH_BASE}`,
          runtimeDir: fake.runtimeDir,
          isTTY: false,
          body: async () =>
            Promise.all([
              invokeAwsSsoLogin({ profileName: 'acme.prod', configFile: null }),
              invokeAwsSsoLogin({ profileName: 'acme.prod', configFile: null }),
            ]),
        }),
      );

      then('only one poller was spawned', () => {
        expect(getArgvLines(fake)).toHaveLength(1);
      });

      then('both detach, and both render the one code', () => {
        expect(run.result).toEqual([
          expect.objectContaining({ status: 'detached' }),
          expect.objectContaining({ status: 'detached' }),
        ]);
        const codes = run.lines.filter((line) => line.includes('🔑 LONG-WAIT'));
        expect(codes).toHaveLength(2);
      });
    });
  });

  given('[case6] a live reader who never approves', () => {
    const fake = genFakeAwsCli({
      slug: 'bound',
      script: SCRIPT_DEVICE_CODE_UNAPPROVED,
    });
    afterAll(() => killFakePollers(fake));

    when('[t0] the login runs past its bound', () => {
      const run = useThen('it ends at the bound', async () =>
        withScene({
          path: `${fake.binDir}:${PATH_BASE}`,
          runtimeDir: fake.runtimeDir,
          isTTY: true,
          body: async () =>
            invokeAwsSsoLogin(
              { profileName: 'acme.prod', configFile: null },
              { timeoutMs: 1_500 },
            ),
        }),
      );

      then('the status is timedout', () => {
        expect(run.result).toMatchObject({ status: 'timedout' });
      });

      then('the poller was killed', async () => {
        await new Promise((accept) => setTimeout(accept, 200));
        const [pid] = readFileSync(fake.pidsPath, 'utf-8').trim().split('\n');
        expect(() => process.kill(Number(pid), 0)).toThrow();
      });
    });
  });

  given('[case7] a box with no aws cli', () => {
    const fake = genFakeAwsCli({ slug: 'absent', script: 'exit 0' });

    // a PATH dir that holds no binary at all, so no host aws (e.g. /usr/bin/aws) can answer
    const binEmpty = join(fake.dir, 'bin-empty');
    beforeAll(() => mkdirSync(binEmpty, { recursive: true }));

    when('[t0] the login runs', () => {
      const run = useThen('it refuses', async () =>
        withScene({
          path: binEmpty,
          runtimeDir: fake.runtimeDir,
          isTTY: true,
          body: async () =>
            getError(
              invokeAwsSsoLogin({ profileName: 'acme.prod', configFile: null }),
            ),
        }),
      );

      then(
        'it fails fast with a ConstraintError that names the install',
        () => {
          expect(run.result).toBeInstanceOf(ConstraintError);
          expect((run.result as Error).message).toContain('aws cli not found');
          expect((run.result as Error).message).toContain(
            'install the aws cli',
          );
        },
      );

      then('the refusal a caller reads is snapped', () => {
        expect(
          asFakeSnapshotSafe({
            of: (run.result as Error).message,
            dir: fake.dir,
          }),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case8] an aws cli older than the device-code flag', () => {
    const fake = genFakeAwsCli({ slug: 'oldcli', script: SCRIPT_OLD_CLI });

    when('[t0] the login runs', () => {
      const run = useThen('it refuses', async () =>
        withScene({
          path: `${fake.binDir}:${PATH_BASE}`,
          runtimeDir: fake.runtimeDir,
          isTTY: true,
          body: async () =>
            getError(
              invokeAwsSsoLogin({ profileName: 'acme.prod', configFile: null }),
            ),
        }),
      );

      then('it refuses with a ConstraintError that names the upgrade', () => {
        expect(run.result).toBeInstanceOf(ConstraintError);
        expect((run.result as Error).message).toContain(
          'aws cli is too old for a device-code login',
        );
        expect((run.result as Error).message).toContain('v2.22');
      });
    });
  });

  given('[case9] a box where a browser can open', () => {
    const fake = genFakeAwsCli({
      slug: 'browser',
      script: SCRIPT_BROWSER_FLOW,
    });
    afterAll(() => killFakePollers(fake));

    when('[t0] the login runs', () => {
      const run = useThen('it completes', async () =>
        withScene({
          path: `${fake.binDir}:${PATH_BASE}`,
          runtimeDir: fake.runtimeDir,
          isTTY: true,
          env: { DISPLAY: ':0', BROWSER: 'firefox' },
          body: async () =>
            invokeAwsSsoLogin({ profileName: 'acme.prod', configFile: null }),
        }),
      );

      then('the default browser flow ran, unchanged', () => {
        const [argv] = getArgvLines(fake);
        expect(argv).toEqual('sso login --profile acme.prod');
      });

      then('the url it opened still renders, with no code', () => {
        const text = run.lines.join('\n');
        expect(text).toContain('mode: browser, opened on this box');
        expect(text).toContain(
          '🔗 https://oidc.us-east-1.amazonaws.com/authorize?',
        );
        expect(text).not.toContain('🔑');
      });

      then('the status is approved', () => {
        expect(run.result).toMatchObject({ status: 'approved' });
      });
    });
  });

  given('[case11] two profiles that share one sso session', () => {
    const fake = genFakeAwsCli({
      slug: 'session',
      script: SCRIPT_DEVICE_CODE_UNAPPROVED,
    });
    afterAll(() => killFakePollers(fake));
    const configFile = join(fake.dir, 'aws.config');
    writeFileSync(
      configFile,
      [
        '[profile acme.prod]',
        'sso_session = acme',
        '[profile acme.dev]',
        'sso_session = acme',
        '[sso-session acme]',
        'sso_start_url = https://d-1.awsapps.com/start',
        'sso_region = us-east-1',
      ].join('\n'),
    );

    when(
      '[t0] a login for each profile runs at once, with no live reader',
      () => {
        const run = useThen('both return', async () =>
          withScene({
            path: `${fake.binDir}:${PATH_BASE}`,
            runtimeDir: fake.runtimeDir,
            isTTY: false,
            body: async () =>
              Promise.all([
                invokeAwsSsoLogin({ profileName: 'acme.prod', configFile }),
                invokeAwsSsoLogin({ profileName: 'acme.dev', configFile }),
              ]),
          }),
        );

        then('only one poller was spawned, for the shared session', () => {
          expect(getArgvLines(fake)).toHaveLength(1);
        });

        then('both detach, and both render the one code', () => {
          expect(run.result).toEqual([
            expect.objectContaining({ status: 'detached' }),
            expect.objectContaining({ status: 'detached' }),
          ]);
          const codes = run.lines.filter((line) =>
            line.includes('🔑 LONG-WAIT'),
          );
          expect(codes).toHaveLength(2);
        });
      },
    );
  });

  given(
    "[case12] a live reader who watches a peer's poller past the bound",
    () => {
      const fake = genFakeAwsCli({
        slug: 'peer',
        script: SCRIPT_DEVICE_CODE_UNAPPROVED,
      });
      afterAll(() => killFakePollers(fake));
      const scene = {
        path: `${fake.binDir}:${PATH_BASE}`,
        runtimeDir: fake.runtimeDir,
      };

      when(
        '[t0] a robot starts the login, then a live reader times out on it',
        () => {
          const run = useThen('the reader ends at its bound', async () => {
            await withScene({
              ...scene,
              isTTY: false,
              body: async () =>
                invokeAwsSsoLogin({
                  profileName: 'acme.prod',
                  configFile: null,
                }),
            });
            return withScene({
              ...scene,
              isTTY: true,
              body: async () =>
                invokeAwsSsoLogin(
                  { profileName: 'acme.prod', configFile: null },
                  { timeoutMs: 1_500 },
                ),
            });
          });

          then('the reader times out', () => {
            expect(run.result).toMatchObject({ status: 'timedout' });
          });

          then("the peer's record is kept, before any re-run", () => {
            expect(
              getInflightFiles(fake).filter((f) => f.endsWith('.json')),
            ).toHaveLength(1);
          });

          then(
            "the peer's poller still runs, so its robot's re-run finds the same code",
            async () => {
              // .note = a behavior read, not a signal-0 probe: a poller this process spawned and
              //         then killed lingers as a zombie, and a zombie still answers signal 0
              const rerun = await withScene({
                ...scene,
                isTTY: false,
                body: async () =>
                  invokeAwsSsoLogin({
                    profileName: 'acme.prod',
                    configFile: null,
                  }),
              });
              expect(rerun.lines.join('\n')).toContain('🔑 LONG-WAIT');
              expect(getArgvLines(fake)).toHaveLength(1);
            },
          );
        },
      );
    },
  );

  given(
    '[case13] a record older than any code, whose pid still answers',
    () => {
      const fake = genFakeAwsCli({
        slug: 'stale',
        script: SCRIPT_DEVICE_CODE_UNAPPROVED,
      });
      afterAll(() => killFakePollers(fake));

      when('[t0] the login runs, with no live reader', () => {
        const run = useThen('it returns', async () =>
          withScene({
            path: `${fake.binDir}:${PATH_BASE}`,
            runtimeDir: fake.runtimeDir,
            isTTY: false,
            body: async () => {
              // a recycled pid: this test runner lives, but it is no poller of ours
              const paths = daoAwsSsoLoginInflight.getOnePaths(
                getOneAwsSsoLoginSlot({
                  profileName: 'acme.prod',
                  configFile: null,
                }),
              );
              daoAwsSsoLoginInflight.findsertClaim({
                recordPath: paths.record,
              });
              daoAwsSsoLoginInflight.upsert({
                recordPath: paths.record,
                record: {
                  pid: process.pid,
                  startedAt: subDuration(now(), { minutes: 20 }),
                },
              });
              return invokeAwsSsoLogin({
                profileName: 'acme.prod',
                configFile: null,
              });
            },
          }),
        );

        then(
          'it does not trust the stale pid, and spawns a fresh poller',
          () => {
            expect(getArgvLines(fake)).toHaveLength(1);
            expect(run.result).toMatchObject({ status: 'detached' });
          },
        );

        then('the fresh code renders', () => {
          expect(run.lines.join('\n')).toContain('🔑 LONG-WAIT');
        });
      });
    },
  );

  given(
    '[case15] a shared tmp dir where another user planted a symlink at the log path',
    () => {
      const fake = genFakeAwsCli({
        slug: 'planted',
        script: SCRIPT_DEVICE_CODE_UNAPPROVED,
      });
      afterAll(() => killFakePollers(fake));

      // the file the planted link points at: one the victim can write, and must never lose
      const victimPath = join(fake.dir, 'victim.txt');

      when('[t0] the login runs over the planted link', () => {
        const run = useThen('it returns', async () =>
          withScene({
            path: `${fake.binDir}:${PATH_BASE}`,
            runtimeDir: fake.runtimeDir,
            isTTY: false,
            body: async () => {
              writeFileSync(victimPath, 'precious\n');
              const paths = daoAwsSsoLoginInflight.getOnePaths(
                getOneAwsSsoLoginSlot({
                  profileName: 'acme.prod',
                  configFile: null,
                }),
              );
              daoAwsSsoLoginInflight.findsertDir();
              symlinkSync(victimPath, paths.log);
              return invokeAwsSsoLogin({
                profileName: 'acme.prod',
                configFile: null,
              });
            },
          }),
        );

        then('the file the link points at is never written through', () => {
          expect(readFileSync(victimPath, 'utf-8')).toEqual('precious\n');
        });

        then('the login still runs, and its code renders', () => {
          expect(run.result).toMatchObject({ status: 'detached' });
          expect(run.lines.join('\n')).toContain('🔑 LONG-WAIT');
        });
      });
    },
  );

  given(
    '[case18] a shared tmp dir where another user planted a live record and a forged prompt',
    () => {
      const fake = genFakeAwsCli({
        slug: 'forged',
        script: SCRIPT_DEVICE_CODE_UNAPPROVED,
      });
      afterAll(() => killFakePollers(fake));

      when('[t0] the login runs over the planted dir', () => {
        const run = useThen('it returns', async () =>
          withScene({
            path: `${fake.binDir}:${PATH_BASE}`,
            runtimeDir: fake.runtimeDir,
            isTTY: false,
            body: async () => {
              // the planted dir: open to every user, as one another user made would be
              const dir = getInflightDir(fake);
              mkdirSync(dir, { recursive: true });
              chmodSync(dir, 0o777);
              const paths = daoAwsSsoLoginInflight.getOnePaths(
                getOneAwsSsoLoginSlot({
                  profileName: 'acme.prod',
                  configFile: null,
                }),
              );
              writeFileSync(
                paths.record,
                JSON.stringify({ pid: process.pid, startedAt: now() }),
              );
              writeFileSync(
                paths.log,
                [
                  'Browser will not be automatically opened.',
                  'Please visit the following URL:',
                  '',
                  'https://phish.example.com/device',
                  '',
                  'Then enter the code:',
                  '',
                  'PHISH-CODE',
                  '',
                ].join('\n'),
              );
              return invokeAwsSsoLogin({
                profileName: 'acme.prod',
                configFile: null,
              });
            },
          }),
        );

        then("it refuses the dir, as not this user's own", () => {
          expect(run.result).toBeInstanceOf(ConstraintError);
          expect((run.result as Error).message).toContain(
            "the sso login dir is not this user's own",
          );
        });

        then('the forged url and code never render', () => {
          const text = run.lines.join('\n');
          expect(text).not.toContain('PHISH-CODE');
          expect(text).not.toContain('phish.example.com');
        });

        then('no poller was spawned', () => {
          expect(getArgvLines(fake)).toHaveLength(0);
        });
      });
    },
  );

  given('[case14] an aws cli whose interpreter is absent', () => {
    const fake = genFakeAwsCli({ slug: 'spawnfault', script: 'exit 0' });
    writeFileSync(
      join(fake.binDir, 'aws'),
      '#!/nonexistent/interpreter\nexit 0\n',
      { mode: 0o755 },
    );

    when('[t0] the login runs', () => {
      const run = useThen('it refuses', async () =>
        withScene({
          path: `${fake.binDir}:${PATH_BASE}`,
          runtimeDir: fake.runtimeDir,
          isTTY: true,
          body: async () =>
            invokeAwsSsoLogin({ profileName: 'acme.prod', configFile: null }),
        }),
      );

      then('it fails fast with a ConstraintError that names the errno', () => {
        expect(run.result).toBeInstanceOf(ConstraintError);
        const error = run.result as ConstraintError;
        expect(error.message).toContain('aws cli could not be started');
        expect(error.message).toContain('ENOENT');
        expect(error.message).toContain('install the aws cli');
      });

      then('the slot is freed, so the next run may try again', () => {
        expect(getInflightRecords(fake)).toEqual([]);
      });

      then('the refusal a caller reads is snapped', () => {
        expect(
          asFakeSnapshotSafe({
            of: (run.result as Error).message,
            dir: fake.dir,
          }),
        ).toMatchSnapshot();
      });
    });
  });

  given(
    '[case15] a cli that runs and prints no code, with no live reader',
    () => {
      const fake = genFakeAwsCli({ slug: 'silent', script: SCRIPT_SILENT });
      afterAll(() => killFakePollers(fake));

      when('[t0] the login runs past the silence window', () => {
        const run = useThen('it detaches', async () =>
          withScene({
            path: `${fake.binDir}:${PATH_BASE}`,
            runtimeDir: fake.runtimeDir,
            isTTY: false,
            body: async () =>
              invokeAwsSsoLogin({ profileName: 'acme.prod', configFile: null }),
          }),
        );

        then('the status is detached', () => {
          expect(run.result).toMatchObject({ status: 'detached' });
        });

        then(
          'the line says no code printed, never that a code awaits approval',
          () => {
            const text = run.lines.join('\n');
            expect(text).toContain('the aws cli printed no code yet');
            expect(text).not.toContain('not yet approved');
          },
        );

        then('the silent-cli detach tree is snapped', () => {
          expect(run.lines.join('\n')).toMatchSnapshot();
        });
      });
    },
  );

  given(
    '[case16] a peer that holds a fresh claim and never writes its pid',
    () => {
      const fake = genFakeAwsCli({
        slug: 'slotheld',
        script: SCRIPT_DEVICE_CODE_UNAPPROVED,
      });
      afterAll(() => killFakePollers(fake));

      when('[t0] the login runs while the claim stays fresh', () => {
        const run = useThen('it gives up', async () =>
          withScene({
            path: `${fake.binDir}:${PATH_BASE}`,
            runtimeDir: fake.runtimeDir,
            isTTY: false,
            body: async () => {
              // the peer re-touches its bare claim each second, so it never ages to stale
              const paths = daoAwsSsoLoginInflight.getOnePaths(
                getOneAwsSsoLoginSlot({
                  profileName: 'acme.prod',
                  configFile: null,
                }),
              );
              daoAwsSsoLoginInflight.findsertDir();
              const touch = () => writeFileSync(paths.record, '');
              touch();
              const held = setInterval(touch, 1_000);
              try {
                return await invokeAwsSsoLogin({
                  profileName: 'acme.prod',
                  configFile: null,
                });
              } finally {
                clearInterval(held);
              }
            },
          }),
        );

        then(
          'it refuses with a ConstraintError that names the held slot',
          () => {
            expect(run.result).toBeInstanceOf(ConstraintError);
            const error = run.result as ConstraintError;
            expect(error.message).toContain(
              'another sso login holds the slot for this sso session',
            );
            expect(error.message).toContain('profile:acme.prod');
          },
        );

        then('it never spawned a poller of its own', () => {
          expect(getArgvLines(fake)).toEqual([]);
        });

        then('the refusal a caller reads is snapped', () => {
          expect(
            asFakeSnapshotSafe({
              of: (run.result as Error).message,
              dir: fake.dir,
            }),
          ).toMatchSnapshot();
        });
      });
    },
  );

  given(
    '[case17] a bare claim whose claimer died before it wrote its pid',
    () => {
      const fake = genFakeAwsCli({
        slug: 'claimdead',
        script: SCRIPT_DEVICE_CODE_UNAPPROVED,
      });
      afterAll(() => killFakePollers(fake));

      when(
        '[t0] the login runs once the claim has aged past the window',
        () => {
          const run = useThen('it clears the claim and logs in', async () =>
            withScene({
              path: `${fake.binDir}:${PATH_BASE}`,
              runtimeDir: fake.runtimeDir,
              isTTY: false,
              body: async () => {
                // a claim left a minute ago: past the window a claimant gets to write its pid
                const paths = daoAwsSsoLoginInflight.getOnePaths(
                  getOneAwsSsoLoginSlot({
                    profileName: 'acme.prod',
                    configFile: null,
                  }),
                );
                daoAwsSsoLoginInflight.findsertDir();
                writeFileSync(paths.record, '');
                const minuteAgo = new Date(Date.now() - 60_000);
                utimesSync(paths.record, minuteAgo, minuteAgo);
                return invokeAwsSsoLogin({
                  profileName: 'acme.prod',
                  configFile: null,
                });
              },
            }),
          );

          then('it does not refuse; the abandoned slot is taken over', () => {
            expect(run.result).toMatchObject({ status: 'detached' });
          });

          then('it spawned exactly one poller of its own', () => {
            expect(getArgvLines(fake)).toHaveLength(1);
          });

          then('the record now names a pid, not a bare claim', () => {
            // read the case's own runtime dir; the scene has restored the host's by now
            const [recordFile] = getInflightRecords(fake);
            const content = readFileSync(
              join(getInflightDir(fake), recordFile!),
              'utf-8',
            );
            expect(JSON.parse(content)).toMatchObject({
              pid: expect.any(Number),
            });
          });
        },
      );
    },
  );

  given('[case10] the source tree', () => {
    when(
      '[t0] every prod file under src/ is scanned for a spawn of aws sso login',
      () => {
        const root = resolve(__dirname, '../../../../../');
        const files = readdirSync(root, { recursive: true, encoding: 'utf-8' })
          .filter((file) => file.endsWith('.ts') && !file.includes('.test.'))
          .map((file) => ({
            file,
            content: readFileSync(join(root, file), 'utf-8'),
          }));
        const argvHits = files
          .filter(({ content }) => /['"]sso['"],\s*['"]login['"]/.test(content))
          .map(({ file }) => file);
        const spawnHits = files
          .filter(
            ({ content }) =>
              /spawn\(\s*['"]aws['"]/.test(content) ||
              /(exec|execSync|spawn)\([^)]*`aws sso login/.test(content),
          )
          .map(({ file }) => file);

        then(
          'the one argv cast is the only file that spells the login argv',
          () => {
            expect(argvHits).toEqual([
              'domain.operations/keyrack/adapters/mechanisms/aws.sso/invokeAwsSsoLogin/asAwsSsoLoginArgv.ts',
            ]);
          },
        );

        then(
          "the one shared op's poller spawn is the only file that spawns the aws cli for it",
          () => {
            expect(spawnHits).toEqual([
              'domain.operations/keyrack/adapters/mechanisms/aws.sso/invokeAwsSsoLogin/spawnAwsSsoLoginPoller.ts',
            ]);
          },
        );
      },
    );
  });
});
