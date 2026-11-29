import { given, then, when } from 'test-fns';

import { asMechLedgerReportLines } from './asMechLedgerReportLines';
import type { MechRecordLine } from './asMechRecordLines';
import type { MechLedgerGrade } from './getAllMechLedgerGrades';

const genLine = (patch: Partial<MechRecordLine>): MechRecordLine => ({
  key: 'ehmpathy.mechanic.guard',
  author: 'repo=ehmpathy/role=mechanic',
  command: 'bash guard.sh',
  lineName: 'guard',
  safety: false,
  cpu: 40,
  wall: 100,
  breach: null,
  ...patch,
});

const genGrade = (patch: Partial<MechLedgerGrade>): MechLedgerGrade => ({
  line: genLine({}),
  runs: 5,
  skips: 0,
  denies: 0,
  timeouts: 0,
  delegated: 0,
  struck: 0,
  cleanCpuP50: 10,
  cleanCpuP95: 20,
  cleanWallP50: 50,
  load1P50: 0.5,
  verdict: 'within',
  ...patch,
});

const GRADE_WITHIN = genGrade({});
const GRADE_NO_DATA = genGrade({
  line: genLine({ key: 'ehmpathy.mechanic.idle', cpu: null, wall: null }),
  runs: 0,
  cleanCpuP50: null,
  cleanCpuP95: null,
  cleanWallP50: null,
  load1P50: null,
  verdict: 'no data',
});
const GRADE_OVER = genGrade({
  line: genLine({ key: 'ehmpathy.mechanic.slow', cpu: 30, wall: null }),
  runs: 12,
  struck: 2,
  delegated: 3,
  cleanCpuP95: 90,
  verdict: 'over (clean cpu)',
});

describe('asMechLedgerReportLines', () => {
  given('[case1] a mix of graded hooks', () => {
    const lines = asMechLedgerReportLines({
      grades: [GRADE_WITHIN, GRADE_NO_DATA, GRADE_OVER],
      days: 7,
      files: 1,
      linesUnread: 0,
    });

    then('the head names the window', () => {
      expect(lines[0]).toEqual('🧮 roles mech ledger --days 7');
    });

    then('a header and one line per grade follow', () => {
      expect(lines).toHaveLength(8);
      expect(lines[1]).toContain('hook');
      expect(lines[1]).toContain('clean cpu p50/p95');
      expect(lines[2]).toContain('ehmpathy.mechanic.guard');
      expect(lines[3]).toContain('ehmpathy.mechanic.idle');
      expect(lines[4]).toContain('ehmpathy.mechanic.slow');
    });

    then('a hook that ran shows its figures', () => {
      expect(lines[2]).toContain('10 ms / 20 ms');
      expect(lines[2]).toContain('50 ms');
      expect(lines[2]).toContain('40/100');
      expect(lines[2]).toContain('0.5');
      expect(lines[2]!.endsWith('within')).toBe(true);
    });

    then('a hook that never ran shows dashes', () => {
      expect(lines[3]).toContain('—');
      expect(lines[3]!.endsWith('no data')).toBe(true);
      expect(lines[3]).not.toContain(' ms');
    });

    then('a half-priced line shows a dash for the absent bound', () => {
      expect(lines[4]).toContain('30/—');
    });

    then('a thin delegate count is noted on the verdict', () => {
      expect(
        lines[4]!.endsWith('over (clean cpu) (clean; deleg thin = 3)'),
      ).toBe(true);
    });

    then('the summary counts each verdict once', () => {
      expect(lines[5]).toEqual('   └─ summary');
      expect(lines[6]).toEqual(
        '      ├─ hooks = 3 · within = 1 · over = 1 · no data = 1 · thin deleg = 1',
      );
      expect(lines[7]).toEqual('      └─ run ledger, 1 day file, 7d');
    });

    then('the runs column aligns right', () => {
      const at = lines[4]!.indexOf(' 12 ') + 1;
      expect(lines[2]![at + 1]).toEqual('5');
      expect(lines[2]![at]).toEqual(' ');
    });

    then('the lines match the snapshot', () => {
      expect(lines).toMatchSnapshot();
    });
  });

  given('[case2] no grades', () => {
    const lines = asMechLedgerReportLines({
      grades: [],
      days: 1,
      files: 0,
      linesUnread: 0,
    });

    then('only the header and a zero summary come back', () => {
      expect(lines).toHaveLength(5);
      expect(lines[2]).toEqual('   └─ summary');
      expect(lines[3]).toEqual(
        '      ├─ hooks = 0 · within = 0 · over = 0 · no data = 0 · thin deleg = 0',
      );
      expect(lines[4]).toEqual('      └─ run ledger, 0 day files, 1d');
    });

    then('the lines match the snapshot', () => {
      expect(lines).toMatchSnapshot();
    });
  });

  given('[case3] unread lines and many day files', () => {
    const lines = asMechLedgerReportLines({
      grades: [GRADE_WITHIN],
      days: 30,
      files: 2,
      linesUnread: 4,
    });

    then('the source names the unread count and a plural noun', () => {
      expect(lines[lines.length - 1]).toEqual(
        '      └─ run ledger, 2 day files, 30d, 4 lines unread',
      );
    });
  });

  given('[case4] delegate counts at the thin bound', () => {
    const asLastCell = (delegated: number): string =>
      asMechLedgerReportLines({
        grades: [genGrade({ delegated })],
        days: 7,
        files: 1,
        linesUnread: 0,
      })[2]!;

    when('delegated is zero', () => {
      then('the verdict has no note', () => {
        expect(asLastCell(0).endsWith('within')).toBe(true);
      });
    });

    when('delegated is just under ten', () => {
      then('the verdict has the note', () => {
        expect(asLastCell(9).endsWith('within (clean; deleg thin = 9)')).toBe(
          true,
        );
      });
    });

    when('delegated is ten', () => {
      then('the verdict has no note', () => {
        expect(asLastCell(10).endsWith('within')).toBe(true);
      });
    });
  });

  given('[case5] a hook that ran but with no load read', () => {
    const lines = asMechLedgerReportLines({
      grades: [genGrade({ load1P50: null })],
      days: 7,
      files: 1,
      linesUnread: 0,
    });

    then('the load column reads a dash', () => {
      expect(lines[2]).toMatch(/0 +— +within$/);
    });
  });
});
