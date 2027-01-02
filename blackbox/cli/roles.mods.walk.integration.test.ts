import * as fs from 'node:fs/promises';
import * as path from 'node:path';

import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { asAmbientBrainPath } from '@/blackbox/.test/infra/asAmbientBrainPath';
import { asCountOfOccurrences } from '@/blackbox/.test/infra/asCountOfOccurrences';
import { asModsPath } from '@/blackbox/.test/infra/asModsPath';
import { genTestTempRepo } from '@/blackbox/.test/infra/genTestTempRepo';
import {
  asSnapshotSafe,
  invokeRhachetCliBinary,
} from '@/blackbox/.test/infra/invokeRhachetCliBinary';
import { setRoleModBootYml } from '@/blackbox/.test/infra/setRoleModBootYml';
import { setupStubBrainPath } from '@/blackbox/.test/infra/setupStubBrainPath';

jest.setTimeout(120_000);

const MOD_LIFEGUARD_SHADOW = 'modded: whistle twice, then wave';
const PATH_TYPO = 'role=surfer/briefs/rule.require.surf-wux.md';
const PATH_LIFEGUARD_BOOT = 'role=lifeguard/boot.yml';
const PATH_VIEW_RECORD = '.agent/repo=test/role=surfer/.modded.json';
const COST_STOP = ['roles', 'cost', '--all', '--when', 'hook.onStop'];
const HAND_BOOT = ['roles', 'boot', '--repo', 'test', '--role', 'surfer'];

/** what one run of the cli said, and how it ended */
type Answer = { status: number | null; stdout: string; stderr: string };

type Repo = { path: string; stubPath: string; home: string };

/**
 * .what = the cli, run in the repo of the walk, as a person at a plain shell runs it
 * .why = the walk is a proof, so its bytes must not hang on the box that runs it:
 *   - HOME is a dir of its own, since enroll names an absent claude login and an absent grove
 *   - a stub claude stands first on PATH, so no real brain spawns
 *   - color is off, whatever a jest worker or a ci runner sets
 */
const rhx = (input: { repo: Repo; args: string[] }): Answer =>
  invokeRhachetCliBinary({
    args: input.args,
    cwd: input.repo.path,
    env: {
      HOME: input.repo.home,
      PATH: input.repo.stubPath,
      FORCE_COLOR: '0',
      NO_COLOR: '1',
    },
    logOnError: false,
  });

/**
 * .what = every word an answer said, stdout then stderr
 */
const asWords = (input: { answer: Answer }): string =>
  `${input.answer.stdout}${input.answer.stderr}`;

/**
 * .what = a step as a person reads it: the command, every word of the answer, the exit code
 * .note = only the per-run bytes are masked, by asSnapshotSafe
 */
const asStepSnapshot = (input: {
  command: string;
  words: string;
  status: number | null;
}): string =>
  asSnapshotSafe(
    [
      `$ ${input.command}`,
      ...(input.words.length > 0 ? [input.words.trimEnd()] : []),
      `exit=${input.status}`,
    ].join('\n'),
  );

/**
 * .what = the notice block a boot carries, from its open tag to its close tag
 */
const asSkipNotice = (input: { boot: string }): string =>
  input.boot.match(/<mods?\.skipped[\s\S]*?<\/mods?\.skipped>/)?.[0] ?? '';

/**
 * .what = the boot.md the enroll rendered for the repo actor
 */
const getRepoActorBoot = (input: { repo: Repo }): Promise<string> =>
  fs.readFile(
    asAmbientBrainPath({ repo: input.repo.path, file: 'boot.md' }),
    'utf-8',
  );

/**
 * .what = assert the answer carries no ansi color byte
 * .why = a jest worker sets FORCE_COLOR, so a run that inherits it would paint the stop notice
 */
const expectNoAnsi = (input: { answer: Answer }): void => {
  expect(input.answer.stdout).not.toContain('\u001b[');
  expect(input.answer.stderr).not.toContain('\u001b[');
};

/**
 * .what = assert a stop that refuses, and ends on its tree
 * .why = no cli error tail may restate the fault below the tree
 */
const expectStopRefused = (input: { answer: Answer; faults: string }): void => {
  const words = asWords({ answer: input.answer });
  expect(input.answer.status).toEqual(2);
  expect(words).toContain(`${input.faults}, `);
  expect(words).toContain('at the first stop of each turn until cured');
  expect(words).not.toContain('[args] roles,cost,--all,--when,hook.onStop');
  expect(words).not.toContain('"modsFaulted"');
  expectNoAnsi({ answer: input.answer });
};

/**
 * .what = the paths a person walks when a mod is at fault, each left to the next as it was left
 * .why = a snapshot proves a shape; a walk proves the journey a person meets: a faulty mod never
 *   refuses init or enroll, the boot names the fault and its fix, the stop pesters until cured,
 *   two faults count apart, and a corrupt view record at a hand boot skips the mod and never
 *   refuses the boot
 *
 * .note = the built cli, run in a temp repo of the `with-mods` fixture, with a stub brain on PATH
 */
describe('roles.mods.walk', () => {
  given('[case1] a repo with two sound mods, walked through four paths', () => {
    const repo = useBeforeAll(async (): Promise<Repo> => {
      const one = await genTestTempRepo({ fixture: 'with-mods' });

      // two sound mods, each pinned to the installed version, so no drift blocks the stop
      await setRoleModBootYml({
        repo: one.path,
        role: 'surfer',
        lines: [
          'of: test/surfer@1.0.0',
          'briefs:',
          '  say:',
          '    - briefs/rule.require.reef-etiquette.md',
          '  not:',
          '    - briefs/rule.forbid.wipeouts.md',
        ],
      });
      await setRoleModBootYml({
        repo: one.path,
        role: 'lifeguard',
        lines: ['of: test/lifeguard@1.0.0'],
      });
      await fs.mkdir(
        asModsPath({ repo: one.path, rel: 'role=lifeguard/briefs' }),
        { recursive: true },
      );
      await fs.writeFile(
        asModsPath({
          repo: one.path,
          rel: 'role=lifeguard/briefs/rule.require.whistle.md',
        }),
        `${MOD_LIFEGUARD_SHADOW}\n`,
      );

      // path 1: a C4 fault, a mod file no say or ref names, beside the sound mod
      await fs.writeFile(
        asModsPath({ repo: one.path, rel: PATH_TYPO }),
        'a typo of a path\n',
      );
      return {
        path: one.path,
        stubPath: setupStubBrainPath({ dir: one.path }),
        home: genTempDir({ slug: 'mods-walk-home' }),
      };
    });

    // path 1: a mod file no say or ref names (C4), beside a sound mod
    when('[t0] path 1: they run init with the fault in place', () => {
      const args = ['init', '--roles', 'surfer', 'lifeguard'];
      const answer = useBeforeAll(async () => rhx({ repo, args }));

      then('it exits 0: a faulty mod never refuses init, and the skip is named', () => {
        expect(answer.status).toEqual(0);
        expect(asWords({ answer })).toContain(
          'skipped, booted as published until cured',
        );
        expect(asWords({ answer })).toContain('role=surfer');
        expectNoAnsi({ answer });
      });

      then('the step matches its snapshot', () => {
        expect(
          asStepSnapshot({
            command: `rhx ${args.join(' ')}`,
            words: asWords({ answer }),
            status: answer.status,
          }),
        ).toMatchSnapshot();
      });
    });

    when('[t1] path 1: they enroll a clone of both roles', () => {
      const args = ['enroll', 'claude', '--roles', 'surfer,lifeguard'];
      const answer = useBeforeAll(async () => rhx({ repo, args }));

      then('it exits 0: a faulty mod never refuses enroll, and the skip is named', () => {
        expect(answer.status).toEqual(0);
        expect(asWords({ answer })).toContain(
          'skipped, booted as published until cured',
        );
        expectNoAnsi({ answer });
      });

      then('the step matches its snapshot', () => {
        expect(
          asStepSnapshot({
            command: `rhx ${args.join(' ')}`,
            words: asWords({ answer }),
            status: answer.status,
          }),
        ).toMatchSnapshot();
      });
    });

    when('[t2] path 1: they read the boot the enroll rendered', () => {
      const boot = useBeforeAll(async () => ({
        text: await getRepoActorBoot({ repo }),
      }));

      then('the boot names the mod dir, the fault, and its fix', () => {
        const notice = asSkipNotice({ boot: boot.text });
        expect(notice).toContain('<mod.skipped of="surfer">');
        expect(notice).toContain('mod = .agent/repo=.mods/role=surfer/');
        expect(notice).toContain('rule.require.surf-wux.md');
        expect(notice).toContain('solve = ');
      });

      then('the sound lifeguard mod still boots, once', () => {
        expect(
          asCountOfOccurrences({
            text: boot.text,
            needle: MOD_LIFEGUARD_SHADOW,
          }),
        ).toEqual(1);
      });

      then('the notice and the count match their snapshot', () => {
        const count = asCountOfOccurrences({
          text: boot.text,
          needle: MOD_LIFEGUARD_SHADOW,
        });
        expect(
          asStepSnapshot({
            command:
              'read the <mod.skipped> block of .agent/.actors/actor.via.repo=ambient/brain/.claude/boot.md',
            words: [
              asSkipNotice({ boot: boot.text }),
              `count of '${MOD_LIFEGUARD_SHADOW}' = ${count}`,
            ].join('\n'),
            status: 0,
          }),
        ).toMatchSnapshot();
      });
    });

    when('[t3] path 1: a session stops', () => {
      const answer = useBeforeAll(async () => rhx({ repo, args: COST_STOP }));

      then('it refuses, exit 2, with 1 fault, and ends on its tree', () => {
        expectStopRefused({ answer, faults: '1 mod fault' });
        expect(asWords({ answer })).toContain('role=surfer');
      });

      then('the step matches its snapshot', () => {
        expect(
          asStepSnapshot({
            command: `rhx ${COST_STOP.join(' ')}`,
            words: asWords({ answer }),
            status: answer.status,
          }),
        ).toMatchSnapshot();
      });
    });

    // path 2: a second fault, the lifeguard mod loses its boot.yml (C1)
    when('[t4] path 2: the lifeguard mod loses its boot.yml, and a session stops', () => {
      const answer = useBeforeAll(async () => {
        await fs.rm(asModsPath({ repo: repo.path, rel: PATH_LIFEGUARD_BOOT }));
        return rhx({ repo, args: COST_STOP });
      });

      then('it refuses, exit 2, with 2 faults counted apart, and ends on its tree', () => {
        expectStopRefused({ answer, faults: '2 mod faults' });
        expect(asWords({ answer })).toContain('role=lifeguard');
        expect(asWords({ answer })).toContain('role=surfer');
      });

      then('the step matches its snapshot', () => {
        expect(
          asStepSnapshot({
            command: `rhx ${COST_STOP.join(' ')}`,
            words: asWords({ answer }),
            status: answer.status,
          }),
        ).toMatchSnapshot();
      });
    });

    // path 3: cure the C4 fault, then the C1 fault
    when('[t5] path 3: the C4 fault is cured, and a session stops', () => {
      const answer = useBeforeAll(async () => {
        await fs.rm(asModsPath({ repo: repo.path, rel: PATH_TYPO }));
        return rhx({ repo, args: COST_STOP });
      });

      then('it refuses, exit 2, with 1 fault, on the lifeguard mod alone', () => {
        expectStopRefused({ answer, faults: '1 mod fault' });
        expect(asWords({ answer })).toContain('role=lifeguard');
        expect(asWords({ answer })).not.toContain('role=surfer');
      });

      then('the step matches its snapshot', () => {
        expect(
          asStepSnapshot({
            command: `rhx ${COST_STOP.join(' ')}`,
            words: asWords({ answer }),
            status: answer.status,
          }),
        ).toMatchSnapshot();
      });
    });

    when('[t6] path 3: the C1 fault is cured, and a session stops', () => {
      const answer = useBeforeAll(async () => {
        await setRoleModBootYml({
          repo: repo.path,
          role: 'lifeguard',
          lines: ['of: test/lifeguard@1.0.0'],
        });
        return rhx({ repo, args: COST_STOP });
      });

      then('it passes, exit 0, and says no word', () => {
        expect(answer.status).toEqual(0);
        expect(asWords({ answer })).toEqual('');
        expectNoAnsi({ answer });
      });

      then('the step matches its snapshot', () => {
        expect(
          asStepSnapshot({
            command: `rhx ${COST_STOP.join(' ')}`,
            words: asWords({ answer }),
            status: answer.status,
          }),
        ).toMatchSnapshot();
      });
    });

    when('[t7] path 3: they enroll again, both cured', () => {
      const args = ['enroll', 'claude', '--roles', 'surfer,lifeguard'];
      const answer = useBeforeAll(async () => rhx({ repo, args }));

      then('it exits 0, and names no skip', () => {
        expect(answer.status).toEqual(0);
        expect(asWords({ answer })).not.toContain(
          'skipped, booted as published until cured',
        );
        expectNoAnsi({ answer });
      });

      then('the step matches its snapshot', () => {
        expect(
          asStepSnapshot({
            command: `rhx ${args.join(' ')}`,
            words: asWords({ answer }),
            status: answer.status,
          }),
        ).toMatchSnapshot();
      });
    });

    // path 4: a corrupt view record (C11), met by a hand roles boot
    when('[t8] path 4: the view record is corrupt, and they boot surfer by hand', () => {
      const answer = useBeforeAll(async () => {
        await fs.writeFile(
          path.join(repo.path, PATH_VIEW_RECORD),
          '{ not json',
        );
        return rhx({ repo, args: HAND_BOOT });
      });

      then('it exits 0: the boot skips the mod, and never refuses', () => {
        expect(answer.status).toEqual(0);
        expect(answer.stderr).toEqual('');
        expectNoAnsi({ answer });
      });

      then('the notice names the record, and the two steps of its fix', () => {
        const notice = asSkipNotice({ boot: answer.stdout });
        expect(notice).toContain(
          '💥 MalfunctionError: the modded view record is unreadable',
        );
        expect(notice).toContain(
          `solve = delete ${PATH_VIEW_RECORD}, then run rhx init --roles +test/surfer to re-link the role`,
        );
      });

      then('the notice matches its snapshot', () => {
        expect(
          asStepSnapshot({
            command: `rhx ${HAND_BOOT.join(' ')} | awk '/<mod\\.skipped/,/<\\/mod\\.skipped>/'`,
            words: `${asSkipNotice({ boot: answer.stdout })}${answer.stderr}`,
            status: answer.status,
          }),
        ).toMatchSnapshot();
      });
    });

    when('[t9] path 4: the printed fix, step 1, they delete the record', () => {
      beforeAll(async () => fs.rm(path.join(repo.path, PATH_VIEW_RECORD)));

      then('the record is gone', async () => {
        await expect(
          fs.access(path.join(repo.path, PATH_VIEW_RECORD)),
        ).rejects.toThrow();
      });

      then('the step matches its snapshot', () => {
        expect(
          asStepSnapshot({
            command: `rm ${PATH_VIEW_RECORD}`,
            words: '',
            status: 0,
          }),
        ).toMatchSnapshot();
      });
    });

    when('[t10] path 4: the printed fix, step 2, they re-link the role', () => {
      const args = ['init', '--roles', '+test/surfer'];
      const answer = useBeforeAll(async () => rhx({ repo, args }));

      then('it exits 0, and the record is made anew', async () => {
        expect(answer.status).toEqual(0);
        expect(asWords({ answer })).toContain('test/surfer');
        expectNoAnsi({ answer });
        await expect(
          fs.access(path.join(repo.path, PATH_VIEW_RECORD)),
        ).resolves.toBeUndefined();
      });

      then('the step matches its snapshot', () => {
        expect(
          asStepSnapshot({
            command: `rhx ${args.join(' ')}`,
            words: asWords({ answer }),
            status: answer.status,
          }),
        ).toMatchSnapshot();
      });
    });

    when('[t11] path 4: they boot surfer by hand, cured', () => {
      const answer = useBeforeAll(async () => rhx({ repo, args: HAND_BOOT }));

      then('it exits 0, carries no skip notice, and carries the modded line', () => {
        expect(answer.status).toEqual(0);
        expect(
          asCountOfOccurrences({ text: answer.stdout, needle: '<mod.skipped' }),
        ).toEqual(0);
        expect(
          asCountOfOccurrences({ text: answer.stdout, needle: 'mind the reef' }),
        ).toEqual(1);
        expectNoAnsi({ answer });
      });

      then('the counts match their snapshot', () => {
        const command = `rhx ${HAND_BOOT.join(' ')}`;
        const countSkipped = asCountOfOccurrences({
          text: answer.stdout,
          needle: '<mod.skipped',
        });
        const countReef = asCountOfOccurrences({
          text: answer.stdout,
          needle: 'mind the reef',
        });
        expect(
          asStepSnapshot({
            command: `${command} | grep -c '<mod.skipped'`,
            words: `${countSkipped}\n$ ${command} | grep -c 'mind the reef'\n${countReef}`,
            status: answer.status,
          }),
        ).toMatchSnapshot();
      });
    });
  });
});
