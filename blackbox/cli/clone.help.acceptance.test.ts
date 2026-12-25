import { given, then, useBeforeAll, when } from 'test-fns';

import { genTestTempRepo } from '@/blackbox/.test/infra/genTestTempRepo';
import {
  asSnapshotSafe,
  invokeRhachetCliBinary,
} from '@/blackbox/.test/infra/invokeRhachetCliBinary';

/**
 * .what = acceptance snapshots for the actor/clone sub-command `--help` surfaces
 * .why =
 *   - `--help` is the one place a human always looks; a thin or absent help is
 *     friction (rule.require.help-on-demand). this surface class already regressed
 *     once (an `enroll --help` bug caught only by review), and the actor/clone
 *     sub-commands had NO test at the level a human/CI actually invokes them
 *   - each case pairs a functional assertion (exit 0 + a key token) with a snapshot,
 *     so a silent drift in the help a human reads reddens a test — never a
 *     snapshot-only failhide
 */
describe('rhx actor/clone --help (acceptance)', () => {
  given('[case1] a repo where the commands are registered', () => {
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'with-multi-skills' }),
    );

    const HELP_CASES = [
      { label: '[t0] actor --help', args: ['actor', '--help'], must: 'list' },
      {
        label: '[t1] actor list --help',
        args: ['actor', 'list', '--help'],
        must: 'actor',
      },
      { label: '[t2] clone --help', args: ['clone', '--help'], must: 'list' },
      {
        label: '[t3] clone list --help',
        args: ['clone', 'list', '--help'],
        must: 'clone',
      },
      {
        label: '[t4] clone say --help',
        args: ['clone', 'say', '--help'],
        must: '--what',
      },
      {
        label: '[t5] clone get --help',
        args: ['clone', 'get', '--help'],
        must: '--tail',
      },
      {
        label: '[t6] clone whoami --help',
        args: ['clone', 'whoami', '--help'],
        must: 'whoami',
      },
      {
        label: '[t7] clone prune --help',
        args: ['clone', 'prune', '--help'],
        must: '--older-than',
      },
      {
        label: '[t8] clone boot --help',
        args: ['clone', 'boot', '--help'],
        must: 'drift',
      },
      {
        label: '[t9] clone boot drift --help',
        args: ['clone', 'boot', 'drift', '--help'],
        must: '--of',
      },
      {
        label: '[t11] clone brain --help',
        args: ['clone', 'brain', '--help'],
        must: 'unpin',
      },
      {
        label: '[t12] clone brain set --help',
        args: ['clone', 'brain', 'set', '--help'],
        must: '--pin',
      },
      {
        label: '[t13] clone brain get --help',
        args: ['clone', 'brain', 'get', '--help'],
        must: '--clone',
      },
      {
        label: '[t14] clone brain unpin --help',
        args: ['clone', 'brain', 'unpin', '--help'],
        must: '--clone',
      },
    ] as const;

    HELP_CASES.forEach((thisCase) => {
      when(thisCase.label, () => {
        const result = useBeforeAll(async () =>
          invokeRhachetCliBinary({
            // default binary = bin/run (the local build with actor/clone); `rhx`
            // would hit bin/rhx, which lacks these unreleased commands
            args: [...thisCase.args],
            cwd: repo.path,
            logOnError: false,
          }),
        );

        then('exits 0 and names its own command/flags', () => {
          expect(result.status).toEqual(0);
          expect(result.stdout).toContain(thisCase.must);
        });

        then('the help text is locked (visual spot-check)', () => {
          expect(asSnapshotSafe(result.stdout)).toMatchSnapshot();
        });
      });
    });

    when('[t8] clone claude --roles mechanic (the inline form, typed on clone)', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['clone', 'claude', '--roles', 'mechanic'],
          cwd: repo.path,
          logOnError: false,
        }),
      );

      then('it is refused, and names the inline form and the actor form', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain("rhx clone has no verb 'claude'");
        expect(result.stderr).toContain('rhx enroll <brain> --roles <roles>');
        expect(result.stderr).toContain('rhx clone make @<slug>');
      });

      then('the refusal is locked (visual spot-check)', () => {
        expect(asSnapshotSafe(result.stderr)).toMatchSnapshot();
      });
    });

    when('[t9] clone @:scout (a clone address, typed with no verb)', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['clone', '@:scout'],
          cwd: repo.path,
          logOnError: false,
        }),
      );

      then('it is refused, and names the verb to reach that clone', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain('to reach @:scout, name a verb first: rhx clone get @:scout');
      });

      then('the refusal is locked (visual spot-check)', () => {
        expect(asSnapshotSafe(result.stderr)).toMatchSnapshot();
      });
    });

    when('[t10] clone lst (a near verb, mistyped)', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['clone', 'lst'],
          cwd: repo.path,
          logOnError: false,
        }),
      );

      then('it is refused, and names the near verb', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain("did you mean 'rhx clone list'?");
      });

      then('the refusal is locked (visual spot-check)', () => {
        expect(asSnapshotSafe(result.stderr)).toMatchSnapshot();
      });
    });
  });
});
