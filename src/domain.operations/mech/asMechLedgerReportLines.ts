import {
  MECH_LEDGER_DELEGATE_THIN,
  type MechLedgerGrade,
} from './getAllMechLedgerGrades';

const DASH = '—';

/**
 * .what = a figure in ms, or a dash where no run measured it
 */
const asMs = (value: number | null): string =>
  value === null ? DASH : `${value} ms`;

/**
 * .what = whether a hook handed off too few calls to its stock hook to judge that cost
 */
const isDelegateThin = (grade: MechLedgerGrade): boolean =>
  grade.delegated > 0 && grade.delegated < MECH_LEDGER_DELEGATE_THIN;

/**
 * .what = the verdict cell, with the delegate note where the delegated cost is too thin to judge
 */
const asVerdictCell = (grade: MechLedgerGrade): string =>
  isDelegateThin(grade)
    ? `${grade.verdict} (clean; deleg thin = ${grade.delegated})`
    : grade.verdict;

/**
 * .what = the cells of one grade, in column order
 */
const asCellsOfGrade = (grade: MechLedgerGrade): string[] => {
  const ran = grade.runs > 0;
  return [
    grade.line.key,
    `${grade.runs}`,
    ran ? `${asMs(grade.cleanCpuP50)} / ${asMs(grade.cleanCpuP95)}` : DASH,
    ran ? asMs(grade.cleanWallP50) : DASH,
    grade.line.cpu === null && grade.line.wall === null
      ? DASH
      : `${grade.line.cpu ?? DASH}/${grade.line.wall ?? DASH}`,
    ran ? `${grade.struck}` : DASH,
    ran && grade.load1P50 !== null ? `${grade.load1P50}` : DASH,
    asVerdictCell(grade),
  ];
};

const HEADER = [
  'hook',
  'runs',
  'clean cpu p50/p95',
  'wall p50',
  'line',
  'struck',
  'load1',
  'verdict',
];

/**
 * .what = the `roles mech ledger` readout: one aligned line per priced hook, then a summary
 * .why = an operator reads which hook spends past its line at a glance (case=5 [t1])
 *
 * .note = the runs column aligns right, so a count reads by its magnitude
 */
export const asMechLedgerReportLines = (input: {
  grades: MechLedgerGrade[];
  days: number;
  files: number;
  linesUnread: number;
}): string[] => {
  const table = [HEADER, ...input.grades.map(asCellsOfGrade)];
  const widths = HEADER.map((_, col) =>
    Math.max(...table.map((cells) => cells[col]!.length)),
  );
  const asLine = (cells: string[]): string =>
    cells
      .map((cell, col) =>
        col === 1 ? cell.padStart(widths[col]!) : cell.padEnd(widths[col]!),
      )
      .join('  ')
      .trimEnd();

  // the summary counts, each verdict once
  const count = (fits: (grade: MechLedgerGrade) => boolean): number =>
    input.grades.filter(fits).length;
  const summary = [
    `hooks = ${input.grades.length}`,
    `within = ${count((grade) => grade.verdict === 'within')}`,
    `over = ${count((grade) => grade.verdict.startsWith('over'))}`,
    `no data = ${count((grade) => grade.verdict === 'no data')}`,
    `thin deleg = ${count(isDelegateThin)}`,
  ].join(' · ');
  const filesNoun = input.files === 1 ? 'day file' : 'day files';
  const unread =
    input.linesUnread > 0 ? `, ${input.linesUnread} lines unread` : '';
  const source = `run ledger, ${input.files} ${filesNoun}, ${input.days}d${unread}`;

  return [
    `🧮 roles mech ledger --days ${input.days}`,
    ...table.map((cells) => `   ├─ ${asLine(cells)}`),
    '   └─ summary',
    `      ├─ ${summary}`,
    `      └─ ${source}`,
  ];
};
