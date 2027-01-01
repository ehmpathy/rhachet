import { given, then, useBeforeAll, when } from 'test-fns';

import { genTestTempRepo } from '@/blackbox/.test/infra/genTestTempRepo';
import {
  asSnapshotSafe,
  invokeRhachetCliBinary,
} from '@/blackbox/.test/infra/invokeRhachetCliBinary';

describe('rhachet ask', () => {
  given('[case0] --help is asked of ask', () => {
    when('[t0] ask --help', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['ask', '--help'],
          cwd: process.cwd(),
        }),
      );

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('it names no option that ask once had', () => {
        expect(result.stdout).not.toContain('--skill');
        expect(result.stdout).not.toContain('--attempts');
        expect(result.stdout).not.toContain('--concurrency');
      });

      then('the help matches its snapshot', () => {
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case1] short flags on ask (`-r`/`-a`) after the enroll `-r` fix', () => {
    // regression clamp: the `--roles` fix made the argv preprocessor recognize
    // `-r`. `-r` is ALSO ask's `--role` alias, so a command-blind encode would
    // rewrite the later `-a` (`--ask`) into a `\u0000a` null byte and break ask.
    // this proves ask's short flags parse identically to the long form.
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'with-registry' }),
    );

    when('[t0] `ask -r any -a "hi"` (short-flag form)', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['ask', '-r', 'any', '-a', 'hi'],
          cwd: repo.path,
          logOnError: false,
        }),
      );

      then('the short flags parse — no null byte leaks into stderr', () => {
        expect(result.stderr).not.toContain('\u0000');
      });

      then('`-r`/`-a` are understood — no absent-option error', () => {
        expect(result.stderr).not.toContain('required option');
      });

      then('reaches brain resolution — the same outcome as the long form', () => {
        // identical to `ask --role any --ask hi`: both parse fully and fail
        // only at brain resolution (no brains in the fixture)
        expect(result.stderr).toContain('no brains available');
      });

      then('the short-flag stderr is locked to a snapshot', () => {
        // snapshot the caller-faced error so a reviewer sees the exact `-r`/`-a`
        // output in the pr diff and any future drift surfaces
        expect(asSnapshotSafe(result.stderr)).toMatchSnapshot();
      });
    });
  });

  given('[case2] a repo with a registry, and an ask that is refused', () => {
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'with-registry' }),
    );

    const REFUSED: { description: string; args: string[]; says: string }[] = [
      {
        description: 'an option that ask once had, `--skill`',
        args: ['ask', '--role', 'any', '--ask', 'hi', '--skill', 'echo'],
        says: "unknown option '--skill'",
      },
      {
        description: 'an option that ask once had, `--attempts`',
        args: ['ask', '--role', 'any', '--ask', 'hi', '--attempts', '3'],
        says: "unknown option '--attempts'",
      },
      {
        description: 'an option that ask once had, `--concurrency`',
        args: ['ask', '--role', 'any', '--ask', 'hi', '--concurrency', '2'],
        says: "unknown option '--concurrency'",
      },
      {
        description: 'a role that is in no registry',
        args: ['ask', '--role', 'badrole', '--ask', 'hi'],
        says: 'no role named',
      },
      {
        description: 'no `--ask`',
        args: ['ask', '--role', 'any'],
        says: '--ask is required',
      },
    ];

    REFUSED.forEach(({ description, args, says }, index) =>
      when(`[t${index}] ask, over ${description}`, () => {
        const result = useBeforeAll(async () =>
          invokeRhachetCliBinary({ args, cwd: repo.path, logOnError: false }),
        );

        then('it is refused, and says why', () => {
          expect(result.status).not.toEqual(0);
          expect(result.stderr).toContain(says);
        });

        then('the refusal matches its snapshot', () => {
          expect(asSnapshotSafe(result.stderr)).toMatchSnapshot();
        });
      }),
    );
  });

});

describe('rhachet list | readme', () => {
  given('[case1] a repo with a registry', () => {
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'with-registry' }),
    );

    [
      ['list'],
      ['list', '--repo', '.this'],
      ['list', '--help'],
      ['readme', '--role', 'any'],
      ['readme', '--help'],
    ].forEach((args, index) =>
      when(`[t${index}] ${args.join(' ')}`, () => {
        const result = useBeforeAll(async () =>
          invokeRhachetCliBinary({ args, cwd: repo.path }),
        );

        then('exits with status 0, and its text matches its snapshot', () => {
          expect(result.status).toEqual(0);
          expect(asSnapshotSafe(result.stdout)).toMatchSnapshot();
        });
      }),
    );

    [
      { args: ['list', '--repo', 'notreal'], says: 'no repo named "notreal"' },
      {
        args: ['readme', '--role', 'any', '--skill', 'echo'],
        says: "unknown option '--skill'",
      },
    ].forEach(({ args, says }, index) =>
      when(`[t${index + 5}] ${args.join(' ')}`, () => {
        const result = useBeforeAll(async () =>
          invokeRhachetCliBinary({ args, cwd: repo.path, logOnError: false }),
        );

        then('it is refused, says why, and matches its snapshot', () => {
          expect(result.status).not.toEqual(0);
          expect(result.stderr).toContain(says);
          expect(asSnapshotSafe(result.stderr)).toMatchSnapshot();
        });
      }),
    );

    when('[t7] list --role any', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({ args: ['list', '--role', 'any'], cwd: repo.path }),
      );

      then('exits with status 0, and its text matches its snapshot', () => {
        expect(result.status).toEqual(0);
        expect(asSnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t8] list --role notreal', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['list', '--role', 'notreal'],
          cwd: repo.path,
          logOnError: false,
        }),
      );

      then('it is refused, says why, and matches its snapshot', () => {
        expect(result.status).not.toEqual(0);
        expect(result.stderr).toContain('no role named "notreal"');
        expect(asSnapshotSafe(result.stderr)).toMatchSnapshot();
      });
    });
  });
});
