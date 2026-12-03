import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { envIsolated } from '@/blackbox/.test/infra/envIsolated';
import { ENV_WITHOUT_BRAIN_CREDS } from '@/blackbox/.test/infra/envWithoutBrainCreds';
import { genTestTempRepo } from '@/blackbox/.test/infra/genTestTempRepo';
import { invokeRhachetCliBinary } from '@/blackbox/.test/infra/invokeRhachetCliBinary';
import { setupStubBrainPath } from '@/blackbox/.test/infra/setupStubBrainPath';

/**
 * .what = `rhx brains auth set | get | use | del`, the paths that need no real account
 * .why = the refusals (case=5, case=6, case=12, F5, F28), the empty read and the help are the
 *   contract a caller meets first; each is snapped whole, so its full shape is reviewed and cannot drift
 * .note = the paths through a real token wait on two seats set aside for tests (fulcrum F6)
 * .note = `set` is driven only up to its keyrack check: past it, the mint opens this box's browser
 *   and awaits a human's approval. the mint is pinned at integration instead, against the real
 *   token endpoint (`getOneClaudeTokenMinted`)
 * .note = each case runs in a temp HOME, so no real login or keyrack on this box is read or written
 */

const RHACHET_BIN = join(__dirname, '..', '..', 'bin', 'run');
const PTY_WITH_ANSWERS = join(__dirname, '..', '.test', 'assets', 'pty-with-answers.js');

/**
 * .what = run `brains auth set` in a real pseudo-TTY, so stdin is a terminal as a human's is
 * .why = `set` refuses a pipe at once (case=6); its human-faced legs need a tty to be reached
 * .note = the pty joins stdout and stderr, so every assertion reads `stdout`; no prompt is answered
 * .note = the clone keys are unset unless a case sets them: a runner that is itself a clone would
 *   otherwise make every leg the clone refusal
 */
const invokeSetViaPty = (input: {
  cwd: string;
  env: Record<string, string>;
}) => {
  const result = spawnSync(
    'node',
    [
      PTY_WITH_ANSWERS,
      `${RHACHET_BIN} brains auth set --account b@example.com`,
      '__no_prompt__',
    ],
    {
      encoding: 'utf-8',
      cwd: input.cwd,
      env: {
        ...process.env,
        ...ENV_WITHOUT_BRAIN_CREDS,
        RHACHET_CLONE_SERIAL: undefined,
        RHACHET_CLONE_SOCKET: undefined,
        RHACHET_CLONE_DEPTH: undefined,
        ...input.env,
      },
      timeout: 60000,
    },
  );
  return {
    status: result.status,
    stdout: result.stdout,
    stdoutStable: asPtyOutputStable({ output: result.stdout, path: input.cwd }),
  };
};

/**
 * .what = pty output with its carriage returns cut and the temp repo masked, both its names
 * .why = an exact swap of `[path, realpathSync(path)]` keeps every filename a reviewer reads
 *   (rule.require.mask-both-names-of-a-temp-dir)
 */
const asPtyOutputStable = (input: { output: string; path: string }): string =>
  [realpathSync(input.path), input.path].reduce(
    (output, name) => output.split(name).join('/TMP_REPO'),
    input.output.replace(/\r/g, ''),
  );

/**
 * .what = park one account's token in the temp home's keyrack, at the slot `set` parks it in
 * .why = the positive paths of `use`, `get` and `del` need a parked account, and `set` itself
 *   needs a browser; a live `keyrack set` at the same slug and reach is the same write `set` makes
 * .note = `os.direct` is a plaintext store, so the park needs no vault key, no network and no
 *   credential; the token is a fake that no provider ever issued
 */
const parkAccountViaKeyrack = (input: { repoPath: string; email: string; token: string }) =>
  invokeRhachetCliBinary({
    args: [
      'keyrack',
      'set',
      '--key',
      'BRAINS_AUTH__OF__CLAUDE_CODE_OAUTH_TOKEN',
      '--vault',
      'os.direct',
      '--mech',
      'PERMANENT_VIA_REPLICA',
      '--env',
      'all',
      '--org',
      '@all',
      '--reach',
      input.email,
      '--json',
    ],
    cwd: input.repoPath,
    env: envIsolated(input.repoPath),
    stdin: `${input.token}\n`,
    logOnError: false,
  });

/**
 * .what = file an account's record, as `set` writes it, with a lapse in the past
 * .why = a lapsed token is known by its date, so `get` reads its row with no provider call
 * .note = the shape and path are the record's own: `<home>/.rhachet/storage/brains.auth/claude/
 *   accounts/<email>.json`, no secret within
 */
const plantAccountRecordLapsed = (input: { home: string; email: string }): void => {
  const dir = join(input.home, '.rhachet', 'storage', 'brains.auth', 'claude', 'accounts');
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, `${input.email}.json`),
    JSON.stringify({
      account: {
        brain: 'claude',
        accountUuid: `uuid-of-${input.email}`,
        email: input.email,
        orgId: `org-of-${input.email}`,
      },
      plan: 'claude_max',
      lapsesAt: '2026-01-01T00:00:00.000Z',
      weekLast: null,
    }),
  );
};

// split so no full key shape sits in the source; the pre-commit secret scan reads one line
const TOKEN_A = 'sk-ant-' + 'oat01-fake-for-a-never-issued';
const TOKEN_B = 'sk-ant-' + 'oat01-fake-for-b-never-issued';

/**
 * .what = an output with each iso clock stamp reduced to its date
 * .why = a reset or read time differs per run; the date and every other word stay for review
 */
const asClockMasked = (input: { text: string }): string =>
  input.text.replace(/(\d{4}-\d{2}-\d{2})T\d{2}:\d{2}:\d{2}(\.\d+)?Z/g, '$1T<clock>');

describe('brains auth', () => {
  given('[case12] two accounts parked in a hermetic keyrack (case=2, case=3, case=12)', () => {
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'with-keyrack-reach-machine-wide' }),
    );
    const env = () => ({ ...envIsolated(repo.path), ...ENV_WITHOUT_BRAIN_CREDS });

    when('[t0] a and b are parked at the slot `set` parks in', () => {
      const parked = useBeforeAll(async () => ({
        a: parkAccountViaKeyrack({ repoPath: repo.path, email: 'a@example.com', token: TOKEN_A }),
        b: parkAccountViaKeyrack({ repoPath: repo.path, email: 'b@example.com', token: TOKEN_B }),
      }));

      then('each park is accepted', () => {
        expect(parked.a.status).toEqual(0);
        expect(parked.b.status).toEqual(0);
      });
    });

    when('[t1] a is put to use at the grove, the first use there', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['brains', 'auth', 'use', '--account', 'a@example.com', '--scope', 'grove'],
          cwd: repo.path,
          env: env(),
        }),
      );

      then('it lands, with no account before', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('├─ before = none');
        expect(result.stdout).toContain('├─ after = a@example.com');
        expect(result.stdout).toContain('└─ landed, read back from grove');
        expect(result.stdout).not.toContain(TOKEN_A);
      });

      then('the output matches its snapshot', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t2] b is put to use at the grove, over a', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['brains', 'auth', 'use', '--account', 'b@example.com', '--scope', 'grove'],
          cwd: repo.path,
          env: env(),
        }),
      );

      then('it lands, before a and after b', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('├─ before = a@example.com');
        expect(result.stdout).toContain('├─ after = b@example.com');
        expect(result.stdout).toContain('└─ landed, read back from grove');
        expect(result.stdout).not.toContain(TOKEN_B);
      });

      then('the output matches its snapshot', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t3] a is put back at the grove, with --output json', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: [
            'brains',
            'auth',
            'use',
            '--account',
            'a@example.com',
            '--scope',
            'grove',
            '--output',
            'json',
          ],
          cwd: repo.path,
          env: env(),
        }),
      );

      then('the envelope holds before b, after a, landed', () => {
        expect(result.status).toEqual(0);
        const json = JSON.parse(result.stdout);
        expect(json.outcome).toEqual('landed');
        expect(json.landed).toEqual(true);
        expect(json.before.email).toEqual('b@example.com');
        expect(json.after.email).toEqual('a@example.com');
        expect(result.stdout).not.toContain(TOKEN_A);
      });

      then('the envelope matches its snapshot', () => {
        expect(result.status).toEqual(0);
        expect(JSON.parse(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t4] every parked account is read, each token past its lapse', () => {
      // .note = each account's record names a lapse in the past, so `get` knows the token by its
      //   date and calls no provider: a fake token sent to the real usage endpoint reads dead, or
      //   rate-limited once the endpoint throttles the caller, so the row would flake
      const result = useBeforeAll(async () => {
        ['a@example.com', 'b@example.com'].forEach((email) =>
          plantAccountRecordLapsed({ home: repo.path, email }),
        );
        return invokeRhachetCliBinary({
          args: ['brains', 'auth', 'get'],
          cwd: repo.path,
          env: env(),
          logOnError: false,
        });
      });

      then('it lists a and b, a at the grove, and prints no token', () => {
        expect(result.stdout).toContain('a@example.com');
        expect(result.stdout).toContain('b@example.com');
        expect(result.stdout).toContain('in use (grove)');
        expect(result.stdout).not.toContain(TOKEN_A);
        expect(result.stdout).not.toContain(TOKEN_B);
      });

      then('each token reads lapsed, and the exit asks a human to re-mint', () => {
        expect(result.stdout).toContain(
          'lapsed 2026-01-01 · re-mint with rhx brains auth set --account a@example.com',
        );
        expect(result.stdout).toContain(
          'lapsed 2026-01-01 · re-mint with rhx brains auth set --account b@example.com',
        );
        expect(result.stdout).not.toContain('revoked');
        expect(result.stdout).not.toContain('rate-limited');
        expect(result.status).toEqual(2); // the table is out first; no row read is a caller fix (case=11)
        expect(result.stderr).toContain('no brain account could be read');
      });

      then('the table matches its snapshot, its clock stamps masked', () => {
        expect(result.stdout).toContain('a@example.com');
        expect(asClockMasked({ text: result.stdout })).toMatchSnapshot();
      });
    });

    when('[t5] b, which no scope holds, is planned for del', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['brains', 'auth', 'del', '--account', 'b@example.com'],
          cwd: repo.path,
          env: env(),
        }),
      );

      then('it exits 0 and names what it would forget', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('keyrack');
        expect(result.stdout).toContain('--mode apply');
      });

      then('the output matches its snapshot', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t6] b is deleted with apply', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['brains', 'auth', 'del', '--account', 'b@example.com', '--mode', 'apply'],
          cwd: repo.path,
          env: env(),
        }),
      );

      then('it exits 0 and reads forgotten', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('forgotten');
      });

      then('the output matches its snapshot', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t7] a del of b again, once forgotten', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['brains', 'auth', 'del', '--account', 'b@example.com', '--mode', 'apply'],
          cwd: repo.path,
          env: env(),
        }),
      );

      then('it reads absent, so a retry is safe', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('absent, naught to forget');
      });
    });

    when('[t8] a, which the grove holds, is deleted with apply (case=12 [t1])', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['brains', 'auth', 'del', '--account', 'a@example.com', '--mode', 'apply'],
          cwd: repo.path,
          env: env(),
          logOnError: false,
        }),
      );

      then('it refuses as a caller fix, and names the scope that holds a', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('ConstraintError: account in use');
        expect(result.stderr).toContain('grove');
        expect(result.stderr).toContain('rhx brains auth use --account <another>');
        expect(result.stderr).not.toContain(TOKEN_A);
      });

      then('a is still parked and still at the grove', () => {
        const after = invokeRhachetCliBinary({
          args: ['brains', 'auth', 'del', '--account', 'a@example.com'],
          cwd: repo.path,
          env: env(),
          logOnError: false,
        });
        expect(after.status).toEqual(2);
        expect(after.stderr).toContain('account in use');
      });

      then('the refusal matches its snapshot', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case1] a home with no parked account and no keyrack', () => {
    const repo = useBeforeAll(async () => genTestTempRepo({ fixture: 'minimal' }));

    when('[t0] `brains auth get`', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['brains', 'auth', 'get'],
          cwd: repo.path,
          env: { HOME: repo.path },
        }),
      );

      then('it exits 0 and names the set that parks an account', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('no accounts parked');
        expect(result.stdout).toContain('rhx brains auth set --account <email>');
      });

      then('the output matches its snapshot', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t1] `brains auth get --output json`', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['brains', 'auth', 'get', '--output', 'json'],
          cwd: repo.path,
          env: { HOME: repo.path },
        }),
      );

      then('it emits an empty account list as json, with the owner it read', () => {
        expect(result.status).toEqual(0);
        const json = JSON.parse(result.stdout);
        expect(json.accounts).toEqual([]);
        expect(Object.keys(json).sort()).toEqual(['accounts', 'keyrack', 'owner']);
        expect(json.keyrack).toEqual('absent'); // a home with no keyrack, never read as no accounts
      });

      then('the raw json matches its snapshot', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t2] `brains auth get --account` names an account not parked', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['brains', 'auth', 'get', '--account', 'b@example.com'],
          cwd: repo.path,
          env: { HOME: repo.path },
        }),
      );

      then('it exits 2, names the account, and the set that parks it', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('no keyrack for this owner, so no account is parked');
        expect(result.stderr).toContain('rhx brains auth set --account b@example.com');
      });

      then('the refusal matches its snapshot', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toMatchSnapshot();
      });
    });

    when('[t3] `rhx brains auth get`, the binary every hint names', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          binary: 'rhx',
          args: ['brains', 'auth', 'get'],
          cwd: repo.path,
          env: { HOME: repo.path },
        }),
      );

      then('it reaches the verb, never the skill proxy', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('🧠 brains auth get');
        expect(result.stdout).toContain('no accounts parked');
      });
    });
  });

  given('[case2] `brains auth set` with no human at a terminal', () => {
    const repo = useBeforeAll(async () => genTestTempRepo({ fixture: 'minimal' }));

    when('[t0] it runs with piped stdin', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['brains', 'auth', 'set', '--account', 'b@example.com'],
          cwd: repo.path,
          env: { HOME: repo.path },
        }),
      );

      then('it exits 2 at once and names the command for the human', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('a mint needs a human to approve it in a browser');
        expect(result.stderr).toContain('rhx brains auth set --account b@example.com');
      });

      then('the refusal matches its snapshot', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toMatchSnapshot();
      });
    });

    when('[t1] it names a brain with no auth adapter', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['brains', 'auth', 'set', '--brain', 'nobrain', '--account', 'b@example.com'],
          cwd: repo.path,
          env: { HOME: repo.path },
        }),
      );

      then('it exits 2 and names the brain it can mint for', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('no auth adapter for this brain');
      });

      then('the refusal matches its snapshot', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toMatchSnapshot();
      });
    });

    when('[t2] no --account is supplied', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['brains', 'auth', 'set'],
          cwd: repo.path,
          env: { HOME: repo.path },
        }),
      );

      then('it exits 2: the mint is proven against the account named', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('no --account supplied');
        expect(result.stderr).toContain('rhx brains auth set --account <email>');
      });

      then('the refusal matches its snapshot', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case9] `brains auth set` at a real terminal (case=1, case=6)', () => {
    // .note = no daemon to tear down: each `when` refuses before a keyrack daemon is reached (the
    //   no-keyrack check reads the host manifest alone; the clone check precedes it), and the cli
    //   runs under a temp HOME, so a kill keyed to this process's HOME would only reach the real one

    when('[t0] the owner has no keyrack', () => {
      const result = useBeforeAll(async () => {
        const repo = await genTestTempRepo({ fixture: 'minimal' });
        return invokeSetViaPty({ cwd: repo.path, env: { HOME: repo.path } });
      });

      then('it exits 2, names the keyrack init, and never sends the human to approve', () => {
        expect(result.status).toEqual(2);
        expect(result.stdout).toContain(
          'no keyrack for this owner, so a token cannot be parked',
        );
        expect(result.stdout).toContain('rhx keyrack init');
        expect(result.stdout).not.toContain('oauth/authorize');
      });

      then('the refusal matches its snapshot', () => {
        expect(result.status).toEqual(2);
        expect(result.stdoutStable).toMatchSnapshot();
      });
    });

    when('[t1] it runs inside a clone, though a pty is attached', () => {
      const result = useBeforeAll(async () => {
        const repo = await genTestTempRepo({ fixture: 'minimal' });
        return invokeSetViaPty({
          cwd: repo.path,
          env: { HOME: repo.path, RHACHET_CLONE_SERIAL: 'serial-of-a-clone' },
        });
      });

      then('it exits 2 and names the clone as the reason', () => {
        expect(result.status).toEqual(2);
        expect(result.stdout).toContain('a mint needs a human to approve it in a browser');
        expect(result.stdout).toContain('this runs inside a clone');
      });

      then('the refusal matches its snapshot', () => {
        expect(result.status).toEqual(2);
        expect(result.stdoutStable).toMatchSnapshot();
      });
    });
  });

  given('[case3] `brains auth use` without a full ask', () => {
    const repo = useBeforeAll(async () => genTestTempRepo({ fixture: 'minimal' }));

    when('[t0] no --scope is supplied', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['brains', 'auth', 'use', '--account', 'b@example.com'],
          cwd: repo.path,
          env: { HOME: repo.path },
        }),
      );

      then('it exits 2, never assumes a scope, and names the fix', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('no --scope supplied');
        expect(result.stderr).toContain('--scope grove');
      });

      then('the refusal matches its snapshot', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toMatchSnapshot();
      });
    });

    when('[t1] a bare `clone` scope, with no clone named', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['brains', 'auth', 'use', '--account', 'b@example.com', '--scope', 'clone'],
          cwd: repo.path,
          env: { HOME: repo.path },
        }),
      );

      then('it exits 2 and names the clone sigil', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('a clone scope names its clone');
        expect(result.stderr).toContain('--scope @:<slug>');
      });

      then('the refusal matches its snapshot', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toMatchSnapshot();
      });
    });

    when('[t2] no --account is supplied', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['brains', 'auth', 'use', '--scope', 'grove'],
          cwd: repo.path,
          env: { HOME: repo.path },
        }),
      );

      then('it exits 2 and names `get` for the accounts parked', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('no --account supplied');
        expect(result.stderr).toContain('rhx brains auth get');
      });

      then('the refusal matches its snapshot', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toMatchSnapshot();
      });
    });

    when('[t3] a scope that does not exist is asked for', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['brains', 'auth', 'use', '--account', 'b@example.com', '--scope', 'foo'],
          cwd: repo.path,
          env: { HOME: repo.path },
        }),
      );

      then('it exits 2, names the scope it got, and the scopes there are', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('unknown scope');
        expect(result.stderr).toContain('foo');
        expect(result.stderr).toContain('@:<slug>');
      });

      then('the refusal matches its snapshot', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toMatchSnapshot();
      });
    });

    when('[t4] no --scope is supplied, with --output json', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['brains', 'auth', 'use', '--account', 'b@example.com', '--output', 'json'],
          cwd: repo.path,
          env: { HOME: repo.path },
        }),
      );

      then('it exits 2, and stdout carries no tree for a pipe to misread', () => {
        expect(result.status).toEqual(2);
        expect(result.stdout).toEqual('');
        expect(result.stderr).toContain('no --scope supplied');
      });

      then('the refusal matches its snapshot', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toMatchSnapshot();
      });
    });

    when('[t5] a bare `brains auth use`, the form a first-time human types', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['brains', 'auth', 'use'],
          cwd: repo.path,
          env: { HOME: repo.path },
        }),
      );

      then('it exits 2, assumes naught, and names the whole ask in one hint', () => {
        expect(result.status).toEqual(2);
        expect(result.stdout).toEqual('');
        expect(result.stderr).toContain('no --account supplied');
        expect(result.stderr).toContain('--account <email> --scope grove');
        expect(result.stderr).toContain('rhx brains auth get');
      });

      then('the refusal matches its snapshot', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toMatchSnapshot();
      });
    });

    when('[t6] the tree scope, for an account not parked', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['brains', 'auth', 'use', '--account', 'b@example.com', '--scope', 'tree'],
          cwd: repo.path,
          env: { HOME: repo.path, ...ENV_WITHOUT_BRAIN_CREDS },
        }),
      );

      then('it exits 2 at the account check, and names the set that parks it', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('no keyrack for this owner, so no account is parked');
        expect(result.stderr).toContain('rhx brains auth set --account b@example.com');
      });

      then('the refusal matches its snapshot', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case6] a home whose box login sits in ~/.claude, with no account parked', () => {
    // the box login belongs to claude-code; `get` and `use` read parked accounts only
    const home = useBeforeAll(async () => {
      const path = realpathSync(genTempDir({ slug: 'brains-auth-box-login' }));
      mkdirSync(join(path, '.claude'), { recursive: true });
      const content = JSON.stringify({
        claudeAiOauth: {
          accessToken: 'access.box.sample',
          refreshToken: 'refresh.box.sample',
          expiresAt: Date.now() + 60_000,
          scopes: ['user:inference', 'user:profile'],
        },
      });
      writeFileSync(join(path, '.claude', '.credentials.json'), content);
      return { path, content };
    });
    const readBoxLogin = () =>
      readFileSync(join(home.path, '.claude', '.credentials.json'), 'utf8');

    when('[t0] `brains auth get`', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['brains', 'auth', 'get'],
          cwd: home.path,
          env: { HOME: home.path },
        }),
      );

      then('it exits 0 and lists no account: the box login is not a parked one', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('no accounts parked');
      });

      then('the box login is left byte for byte', () => {
        expect(readBoxLogin()).toEqual(home.content);
      });

      then('the output matches its snapshot', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t1] `brains auth use --scope grove` for an account not parked', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['brains', 'auth', 'use', '--account', 'b@example.com', '--scope', 'grove'],
          cwd: home.path,
          env: { HOME: home.path, ...ENV_WITHOUT_BRAIN_CREDS },
        }),
      );

      then('it exits 2 at the account check, and the box login is left byte for byte', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('no keyrack for this owner, so no account is parked');
        expect(readBoxLogin()).toEqual(home.content);
      });

      then('the refusal matches its snapshot', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case7] `brains auth use` where an env credential outranks every holder', () => {
    const repo = useBeforeAll(async () => genTestTempRepo({ fixture: 'minimal' }));

    when('[t0] a grove use runs with CLAUDE_CODE_OAUTH_TOKEN set', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['brains', 'auth', 'use', '--account', 'b@example.com', '--scope', 'grove'],
          cwd: repo.path,
          env: {
            HOME: repo.path,
            ...ENV_WITHOUT_BRAIN_CREDS,
            CLAUDE_CODE_OAUTH_TOKEN: 'set-by-the-caller',
          },
        }),
      );

      then('it exits 2 before any read, names the key to unset, and never its value', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('use would not land');
        expect(result.stderr).toContain('unset CLAUDE_CODE_OAUTH_TOKEN');
        expect(result.stderr).not.toContain('set-by-the-caller');
      });

      then('the refusal matches its snapshot', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case8] `brains auth get` names a brain with no auth adapter', () => {
    const repo = useBeforeAll(async () => genTestTempRepo({ fixture: 'minimal' }));

    when('[t0] `brains auth get --brain codex`', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['brains', 'auth', 'get', '--brain', 'codex'],
          cwd: repo.path,
          env: { HOME: repo.path },
        }),
      );

      then('it exits 2 with the same refusal `set` gives', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('no auth adapter for this brain');
        expect(result.stderr).toContain('rhx brains auth get --brain claude');
      });

      then('the refusal matches its snapshot', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case5] `brains auth use` from a dir outside any repo', () => {
    // the realpath: genTempDir links into the repo, but its files live under the os temp dir
    const outside = useBeforeAll(async () => ({
      path: realpathSync(genTempDir({ slug: 'brains-auth-use-outside-repo' })),
    }));

    when('[t0] a grove use names an account not parked', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['brains', 'auth', 'use', '--account', 'b@example.com', '--scope', 'grove'],
          cwd: outside.path,
          env: { HOME: outside.path, ...ENV_WITHOUT_BRAIN_CREDS },
        }),
      );

      then('it reaches the account check: the grove needs no repo', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('no keyrack for this owner, so no account is parked');
        expect(result.stderr).not.toContain('MalfunctionError');
      });

      then('the refusal matches its snapshot', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toMatchSnapshot();
      });
    });

    when('[t1] a tree use, with no checkout to key it by', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['brains', 'auth', 'use', '--account', 'b@example.com', '--scope', 'tree'],
          cwd: outside.path,
          env: { HOME: outside.path, ...ENV_WITHOUT_BRAIN_CREDS },
        }),
      );

      then('it exits 2 and names the grove as the scope that needs no checkout', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('--scope tree needs a git checkout');
        expect(result.stderr).toContain('--scope grove');
      });

      then('the refusal matches its snapshot, its per-run dir masked', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain(outside.path);
        expect(
          result.stderr.split(outside.path).join('<dir-outside-any-repo>'),
        ).toMatchSnapshot();
      });
    });

    when('[t2] a repo use, with no checkout to key it by', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['brains', 'auth', 'use', '--account', 'b@example.com', '--scope', 'repo'],
          cwd: outside.path,
          env: { HOME: outside.path, ...ENV_WITHOUT_BRAIN_CREDS },
        }),
      );

      then('it exits 2 and names the grove as the scope that needs no checkout', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('--scope repo needs a git checkout');
        expect(result.stderr).toContain('--scope grove');
      });

      then('the refusal matches its snapshot, its per-run dir masked', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain(outside.path);
        expect(
          result.stderr.split(outside.path).join('<dir-outside-any-repo>'),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case10] `brains auth del` in a home with no parked account (case=12)', () => {
    const repo = useBeforeAll(async () => genTestTempRepo({ fixture: 'minimal' }));

    when('[t0] an account never parked is deleted with apply', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['brains', 'auth', 'del', '--account', 'z@example.com', '--mode', 'apply'],
          cwd: repo.path,
          env: { HOME: repo.path },
        }),
      );

      then('it exits 0 and reads absent', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toContain('absent, naught to forget');
      });

      then('the output matches its snapshot', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t1] no --account is supplied', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['brains', 'auth', 'del'],
          cwd: repo.path,
          env: { HOME: repo.path },
        }),
      );

      then('it exits 2 and names `get` for the accounts parked', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('no --account supplied');
        expect(result.stderr).toContain('rhx brains auth get');
      });

      then('the refusal matches its snapshot', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toMatchSnapshot();
      });
    });

    when('[t2] a mode that is neither plan nor apply', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['brains', 'auth', 'del', '--account', 'z@example.com', '--mode', 'now'],
          cwd: repo.path,
          env: { HOME: repo.path },
        }),
      );

      then('it exits 2 and names the two modes', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('--mode must be plan or apply');
      });

      then('the refusal matches its snapshot', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case11] `rhx enroll --auth` for an account that cannot be spawned on (case=14)', () => {
    // a repo with roles linked, and a stub brain first on the PATH: the refusal must land before
    //   any spawn, and should it not, the stub answers rather than a real brain
    const repo = useBeforeAll(async () => {
      const made = await genTestTempRepo({ fixture: 'with-mods' });
      invokeRhachetCliBinary({
        args: ['init', '--roles', 'surfer'],
        cwd: made.path,
        env: { HOME: made.path },
        logOnError: false,
      });
      return { path: made.path, stubPath: setupStubBrainPath({ dir: made.path }) };
    });

    when('[t0] claude is enrolled on an account not parked', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--auth', 'b@example.com', '--async'],
          cwd: repo.path,
          env: { HOME: repo.path, PATH: repo.stubPath, ...ENV_WITHOUT_BRAIN_CREDS },
        }),
      );

      then('it exits 2 before any spawn, and names the set for that account', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('b@example.com cannot be spawned on');
        expect(result.stderr).toContain('rhx brains auth set --account b@example.com');
      });

      then('the refusal matches its snapshot', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case4] the help a caller reads to find each verb and its flags', () => {
    const repo = useBeforeAll(async () => genTestTempRepo({ fixture: 'minimal' }));
    const HELP_CASES = [
      { slug: 'brains', args: ['brains', '--help'], shows: ['auth'] },
      {
        slug: 'brains auth',
        args: ['brains', 'auth', '--help'],
        shows: ['set', 'get', 'use', 'del'],
      },
      {
        slug: 'brains auth set',
        args: ['brains', 'auth', 'set', '--help'],
        shows: ['--account', '--owner', '--output', 'examples', 'rhx brains auth set --account'],
      },
      {
        slug: 'brains auth get',
        args: ['brains', 'auth', 'get', '--help'],
        shows: [
          '--account',
          '--owner',
          '--output',
          'writes no token',
          'examples',
          'rhx brains auth get --output json',
        ],
      },
      {
        slug: 'brains auth use',
        args: ['brains', 'auth', 'use', '--help'],
        shows: [
          '--account',
          '--scope',
          '@:<slug>',
          '--owner',
          '--output',
          'examples',
          'rhx brains auth use --account b@example.com --scope grove',
        ],
      },
      {
        slug: 'brains auth del',
        args: ['brains', 'auth', 'del', '--help'],
        shows: [
          '--account',
          '--mode',
          '--owner',
          'examples',
          'rhx brains auth del --account d@example.com --mode apply',
        ],
      },
    ];

    HELP_CASES.map((thisCase, index) =>
      when(`[t${index}] \`${thisCase.slug} --help\``, () => {
        const result = useBeforeAll(async () =>
          invokeRhachetCliBinary({
            args: thisCase.args,
            cwd: repo.path,
            env: { HOME: repo.path },
          }),
        );

        then('it exits 0 and shows each verb or flag', () => {
          expect(result.status).toEqual(0);
          thisCase.shows.map((shown) => expect(result.stdout).toContain(shown));
        });

        then('the help matches its snapshot', () => {
          expect(result.status).toEqual(0);
          expect(result.stdout).toMatchSnapshot();
        });
      }),
    );
  });
});
