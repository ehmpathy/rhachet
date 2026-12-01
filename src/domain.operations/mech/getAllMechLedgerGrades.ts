import type { MechLedgerEntry } from '@src/domain.objects/MechLedgerEntry';

import type { MechRecordLine } from './asMechRecordLines';
import { asPercentileOfNumbers } from './asPercentileOfNumbers';

/**
 * .what = below this many delegated runs, the delegated cost is too thin to judge
 * .why = a hook that hands off a handful of doubtful calls shows a few slow runs; a verdict on
 *   three samples would read noise as a breach
 */
export const MECH_LEDGER_DELEGATE_THIN = 10;

/**
 * .what = how one priced line fared in a ledger window
 *
 * .note = `runs` counts every run the line started (a plain run, or one the timeout ended);
 *   skips and denies start no process, so they are no run
 * .note = `clean` runs are runs not handed to a stock hook (`delegated`); the line bounds them
 * .note = each figure is null where no run measured it, never a zero
 */
export interface MechLedgerGrade {
  line: MechRecordLine;
  runs: number;
  skips: number;
  denies: number;
  timeouts: number;
  delegated: number;
  struck: number;
  cleanCpuP50: number | null;
  cleanCpuP95: number | null;
  cleanWallP50: number | null;
  load1P50: number | null;
  verdict: 'within' | 'over (clean cpu)' | 'over (clean wall)' | 'no data';
}

/**
 * .what = the measured values of one figure, with the unmeasured (-1) left out
 */
const asMeasured = (values: number[]): number[] =>
  values.filter((value) => value >= 0);

/**
 * .what = the verdict of a line on its clean figures
 * .why = cpu is judged at p95, as a hook pays its slow tail on every event; wall is judged at
 *   p50, as wall swings with the box's load and a p95 on it would grade the box, not the hook
 */
const asVerdictOfLine = (input: {
  line: MechRecordLine;
  runs: number;
  cleanCpuP95: number | null;
  cleanWallP50: number | null;
}): MechLedgerGrade['verdict'] => {
  if (input.runs === 0) return 'no data';
  if (
    input.line.cpu !== null &&
    input.cleanCpuP95 !== null &&
    input.cleanCpuP95 > input.line.cpu
  )
    return 'over (clean cpu)';
  if (
    input.line.wall !== null &&
    input.cleanWallP50 !== null &&
    input.cleanWallP50 > input.line.wall
  )
    return 'over (clean wall)';
  return 'within';
};

/**
 * .what = grade each priced line of the record against the ledger entries of a window
 * .why = `roles mech ledger` answers "which hook spends past its line?" on what the hooks
 *   actually spent, in the seat that spent it
 *
 * .note = a line with no entry reads `no data`, never a zero cost (case=5 [t2])
 * .note = an entry whose key no line has (a malformed rule, a line since retired) grades no line
 */
export const getAllMechLedgerGrades = (input: {
  lines: MechRecordLine[];
  entries: MechLedgerEntry[];
}): MechLedgerGrade[] =>
  input.lines.map((line) => {
    // the entries of this line, by the key the dispatcher wrote
    const entries = input.entries.filter((entry) => entry.mech === line.key);
    const ran = entries.filter(
      (entry) => entry.cut === null || entry.cut === 'timeout',
    );
    const clean = ran.filter((entry) => !entry.delegated);

    // the clean figures, each over the runs that measured it
    const cpus = asMeasured(clean.map((entry) => entry.cpu));
    const walls = asMeasured(clean.map((entry) => entry.wall));
    const loads = asMeasured(ran.map((entry) => entry.load1));
    const cleanCpuP95 = asPercentileOfNumbers({ values: cpus, percentile: 95 });
    const cleanWallP50 = asPercentileOfNumbers({
      values: walls,
      percentile: 50,
    });

    return {
      line,
      runs: ran.length,
      skips: entries.filter((entry) => entry.cut === 'skipped').length,
      denies: entries.filter((entry) => entry.cut === 'deny').length,
      timeouts: entries.filter((entry) => entry.cut === 'timeout').length,
      delegated: ran.length - clean.length,
      struck: ran.filter((entry) => entry.struck).length,
      cleanCpuP50: asPercentileOfNumbers({ values: cpus, percentile: 50 }),
      cleanCpuP95,
      cleanWallP50,
      load1P50: asPercentileOfNumbers({ values: loads, percentile: 50 }),
      verdict: asVerdictOfLine({
        line,
        runs: ran.length,
        cleanCpuP95,
        cleanWallP50,
      }),
    };
  });
