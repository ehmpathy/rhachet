import { given, then } from 'test-fns';

import {
  asMechMeasureReportLines,
  type MechMeasureCase,
} from './asMechMeasureReportLines';
import type { MechMeasureRun } from './asMechMeasureRunOfOutputs';

/**
 * .what = `count` like runs of one side, at one cpu and wall
 */
const genRuns = (input: {
  run: Omit<MechMeasureRun, 'cpu' | 'wall'>;
  cpu: number;
  wall: number;
  count: number;
}): MechMeasureRun[] =>
  Array.from({ length: input.count }, () => ({
    ...input.run,
    cpu: { milliseconds: input.cpu },
    wall: { milliseconds: input.wall },
  }));

const BLOCKED_BY_HOOK = {
  verdict: 'blocked',
  exit: 2,
  text: 'writes are forbidden here',
  path: 'ran',
} as const;
const BLOCKED_BY_DENY = { ...BLOCKED_BY_HOOK, path: 'deny' } as const;
const ALLOWED_BY_HOOK = {
  verdict: 'allowed',
  exit: 0,
  text: '',
  path: 'ran',
} as const;
const SKIPPED_BY_MATCHER = { ...ALLOWED_BY_HOOK, path: 'matcher' } as const;
const SKIPPED_BY_FITS = { ...ALLOWED_BY_HOOK, path: 'fits' } as const;

/**
 * .what = one payload with its stock and prefiltered runs
 */
const genCase = (input: {
  name: string;
  text: string;
  stock: Omit<MechMeasureRun, 'cpu' | 'wall'>;
  fast: Omit<MechMeasureRun, 'cpu' | 'wall'>;
  fastCpuMs: number;
}): MechMeasureCase => ({
  payload: { name: input.name, text: input.text, event: 'PreToolUse' },
  stock: genRuns({ run: input.stock, cpu: 38, wall: 41, count: 3 }),
  fast: genRuns({
    run: input.fast,
    cpu: input.fastCpuMs,
    wall: input.fastCpuMs + 2,
    count: 3,
  }),
});

const INVOCATION = 'roles mech measure --hook forbid-planmode --runs 3';

describe('asMechMeasureReportLines', () => {
  given(
    '[case1] a deny hook whose every verdict matches its stock twin',
    () => {
      const report = asMechMeasureReportLines({
        invocation: INVOCATION,
        key: 'ehmpathy.mechanic.forbid-planmode',
        corpusPath:
          '.agent/repo=ehmpathy/role=mechanic/.corpus/forbid-planmode',
        runs: 3,
        cases: [
          genCase({
            name: 'Write/a.json',
            text: '{"tool_name":"Write","tool_input":{"file_path":"a.md"}}',
            stock: BLOCKED_BY_HOOK,
            fast: BLOCKED_BY_DENY,
            fastCpuMs: 4,
          }),
          genCase({
            name: 'Bash/b.json',
            text: '{"tool_name":"Bash","tool_input":{"command":"pwd"}}',
            stock: SKIPPED_BY_MATCHER,
            fast: SKIPPED_BY_MATCHER,
            fastCpuMs: 3,
          }),
        ],
      });

      then('no refusal on stderr', () => {
        expect(report.stderr).toBeNull();
      });

      then(
        'parity counts each verdict, and the blocks with the same text',
        () => {
          expect(report.stdout).toContain(
            '   │  └─ 2 of 2 verdicts match the stock twin (1 blocked, 1 of them with the same text; 1 allowed)',
          );
        },
      );

      then(
        'cost names each class against its stock twin, and how it cut',
        () => {
          expect(report.stdout).toContain(
            '      ├─ fit = cpu 4 ms · wall 6 ms (stock 38 · 41) · deny text, no process',
          );
          expect(report.stdout).toContain(
            '      └─ misfit = cpu 3 ms · wall 5 ms (stock 38 · 41) · the matcher skips it',
          );
        },
      );

      then('the readout reads as before', () => {
        expect(report.stdout.join('\n')).toMatchSnapshot();
      });
    },
  );

  given(
    '[case2] a fits regex that skips a payload the stock hook refuses',
    () => {
      const report = asMechMeasureReportLines({
        invocation: INVOCATION,
        key: 'ehmpathy.mechanic.forbid-shouted-readme',
        corpusPath: 'corpus',
        runs: 3,
        cases: [
          genCase({
            name: 'Write/readme.json',
            text: '{"tool_name":"Write","tool_input":{"file_path":"docs/README.md"}}',
            stock: BLOCKED_BY_HOOK,
            fast: SKIPPED_BY_FITS,
            fastCpuMs: 3,
          }),
          genCase({
            name: 'Write/notes.json',
            text: '{"tool_name":"Write","tool_input":{"file_path":"notes.md"}}',
            stock: ALLOWED_BY_HOOK,
            fast: SKIPPED_BY_FITS,
            fastCpuMs: 3,
          }),
        ],
      });

      then('parity names the one disagreement', () => {
        expect(report.stdout).toContain(
          '   │  └─ 1 of 2 verdicts match the stock twin (0 blocked, 0 of them with the same text; 1 allowed)',
        );
      });

      then('stderr names the payload, both verdicts, and the fix', () => {
        expect(report.stderr).toEqual([
          '✋ ConstraintError: the prefiltered hook disagrees with its stock twin on 1 of 2 payloads',
          '   ├─ hook = ehmpathy.mechanic.forbid-shouted-readme',
          '   └─ Write/readme.json',
          '      ├─ payload = Write {"file_path":"docs/README.md"}',
          '      ├─ stock = blocked · prefiltered = skipped (its fits skip it)',
          '      └─ fix: widen the fits: regex of its mech.yml line so every stock refusal fits it',
        ]);
      });
    },
  );

  given(
    '[case3] a deny line that refuses a payload the stock hook allows',
    () => {
      const report = asMechMeasureReportLines({
        invocation: INVOCATION,
        key: 'ehmpathy.mechanic.forbid-planmode',
        corpusPath: 'corpus',
        runs: 3,
        cases: [
          genCase({
            name: 'plain.json',
            text: 'no json here',
            stock: ALLOWED_BY_HOOK,
            fast: BLOCKED_BY_DENY,
            fastCpuMs: 3,
          }),
        ],
      });

      then(
        'the fix names the matcher or the deny, and a raw payload reads as its text',
        () => {
          expect(report.stderr).toContain('      ├─ payload = no json here');
          expect(report.stderr).toContain(
            '      ├─ stock = allowed · prefiltered = blocked',
          );
          expect(report.stderr).toContain(
            '      └─ fix: the deny text refuses every call its matcher meets: narrow the matcher, or drop deny: from its mech.yml line',
          );
        },
      );
    },
  );

  given(
    '[case4] a payload that is json, but no object (a corpus file of `null`)',
    () => {
      const report = asMechMeasureReportLines({
        invocation: INVOCATION,
        key: 'ehmpathy.mechanic.forbid-planmode',
        corpusPath: 'corpus',
        runs: 3,
        cases: [
          genCase({
            name: 'null.json',
            text: 'null',
            stock: ALLOWED_BY_HOOK,
            fast: BLOCKED_BY_DENY,
            fastCpuMs: 3,
          }),
        ],
      });

      then('it reads as its raw text, never a throw', () => {
        expect(report.stderr).toContain('      ├─ payload = null');
      });
    },
  );
});
