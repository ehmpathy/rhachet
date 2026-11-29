import { asIsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import {
  MechLedgerEntry,
  type MechLedgerEntryCut,
} from '@src/domain.objects/MechLedgerEntry';

import { asMechLedgerReportLines } from './asMechLedgerReportLines';
import type { MechRecordLine } from './asMechRecordLines';
import { getAllMechLedgerGrades } from './getAllMechLedgerGrades';

/**
 * .what = a priced line, with its key cast as the dispatcher casts it
 */
const genLine = (input: {
  lineName: string;
  cpu: number | null;
  wall: number | null;
}): MechRecordLine => ({
  key: `ehmpathy.mechanic.${input.lineName}`,
  author: 'repo=ehmpathy/role=mechanic',
  command: `bash ${input.lineName}.sh`,
  lineName: input.lineName,
  safety: false,
  cpu: input.cpu,
  wall: input.wall,
  breach: null,
});

/**
 * .what = one ledger entry of a line, a plain run unless named otherwise
 */
const genEntry = (input: {
  line: MechRecordLine;
  cpu: number;
  wall: number;
  delegated?: boolean;
  struck?: boolean;
  cut?: MechLedgerEntryCut;
}): MechLedgerEntry =>
  new MechLedgerEntry({
    mech: input.line.key,
    at: asIsoTimeStamp('2026-11-29T01:00:00.000Z'),
    event: 'PreToolUse',
    exit: 0,
    cpu: input.cpu,
    wall: input.wall,
    delegated: input.delegated ?? false,
    struck: input.struck ?? false,
    load1: 2,
    cut: input.cut ?? null,
  });

describe('getAllMechLedgerGrades', () => {
  given(
    '[case1] four priced lines, each with its own story in the ledger',
    () => {
      const fast = genLine({ lineName: 'guard.fast', cpu: 44, wall: 85 });
      const slow = genLine({
        lineName: 'check-permissions',
        cpu: 20,
        wall: 30,
      });
      const handoff = genLine({ lineName: 'web.fast', cpu: 20, wall: 30 });
      const silent = genLine({ lineName: 'onstop', cpu: 10, wall: 20 });
      const entries = [
        // the fast guard: within its line; a skip and a deny start no run
        genEntry({ line: fast, cpu: 6, wall: 9 }),
        genEntry({ line: fast, cpu: 14, wall: 9 }),
        genEntry({ line: fast, cpu: 0, wall: 0, cut: 'skipped' }),
        genEntry({ line: fast, cpu: 0, wall: 0, cut: 'deny' }),
        // the slow guard: its cpu tail is past its line, and one run was struck
        genEntry({ line: slow, cpu: 607, wall: 1043, struck: true }),
        genEntry({ line: slow, cpu: 880, wall: 1043 }),
        // the handoff guard: clean runs within, three runs handed to the stock hook
        genEntry({ line: handoff, cpu: 4, wall: 5 }),
        genEntry({ line: handoff, cpu: 900, wall: 950, delegated: true }),
        genEntry({ line: handoff, cpu: 900, wall: 950, delegated: true }),
        genEntry({ line: handoff, cpu: 900, wall: 950, delegated: true }),
        // a key no line has, as a malformed rule writes it
        genEntry({
          line: genLine({ lineName: 'x', cpu: null, wall: null }),
          cpu: 0,
          wall: 0,
        }),
      ];

      when('[t0] the lines are graded', () => {
        const grades = getAllMechLedgerGrades({
          lines: [fast, slow, handoff, silent],
          entries,
        });

        then(
          'a line under its bounds reads `within`, and skips and denies are no run',
          () => {
            expect(grades[0]).toMatchObject({
              runs: 2,
              skips: 1,
              denies: 1,
              cleanCpuP50: 6,
              cleanCpuP95: 14,
              verdict: 'within',
            });
          },
        );

        then(
          'a line whose clean cpu tail is past its bound reads `over (clean cpu)`',
          () => {
            expect(grades[1]).toMatchObject({
              runs: 2,
              struck: 1,
              verdict: 'over (clean cpu)',
            });
          },
        );

        then(
          'a delegated run is no clean run, so a handoff cannot breach the fast line',
          () => {
            expect(grades[2]).toMatchObject({
              runs: 4,
              delegated: 3,
              cleanCpuP95: 4,
              verdict: 'within',
            });
          },
        );

        then('a line with no entry reads `no data`, never a zero cost', () => {
          expect(grades[3]).toMatchObject({
            runs: 0,
            cleanCpuP50: null,
            cleanWallP50: null,
            verdict: 'no data',
          });
        });

        then('the readout names each verdict, in an aligned table', () => {
          const lines = asMechLedgerReportLines({
            grades,
            days: 1,
            files: 1,
            linesUnread: 0,
          });
          expect(lines.at(-2)).toEqual(
            '      ├─ hooks = 4 · within = 2 · over = 1 · no data = 1 · thin deleg = 1',
          );
          expect(lines.join('\n')).toMatchSnapshot();
        });
      });
    },
  );

  given('[case2] a line whose clean wall is past its bound, cpu within', () => {
    const line = genLine({ lineName: 'net', cpu: 50, wall: 100 });

    then('it reads `over (clean wall)`', () => {
      const [grade] = getAllMechLedgerGrades({
        lines: [line],
        entries: [
          genEntry({ line, cpu: 10, wall: 400 }),
          genEntry({ line, cpu: 10, wall: 400 }),
        ],
      });
      expect(grade?.verdict).toEqual('over (clean wall)');
    });

    then('an unmeasured wall (-1) is left out, so it grades no breach', () => {
      const [grade] = getAllMechLedgerGrades({
        lines: [line],
        entries: [genEntry({ line, cpu: 10, wall: -1 })],
      });
      expect(grade).toMatchObject({ cleanWallP50: null, verdict: 'within' });
    });
  });
});
