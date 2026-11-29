import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import type { MechUnitLine } from './asMechUnitLinesOfFiles';
import { asSystemdPropsOfShow } from './asSystemdPropsOfShow';
import { genMechUnitVerdictOfRun } from './genMechUnitVerdictOfRun';
import type { MechSystemctl } from './getOneMechSystemctl';
import { setMechUnitBenched } from './setMechUnitBenched';

/**
 * .what = the outcome of one poll of one daemon
 *
 * - `benched`  = a marker stands; the daemon is stopped again, idempotently
 * - `idle`     = the daemon is not active; its baseline is dropped
 * - `baseline` = the first read since it started (or since its counter fell); no rate yet
 * - `measured` = a rate was written and the line is within its gate
 * - `tripped`  = the rate tripped the line, and the daemon is benched
 */
export type MechUnitPollOutcome =
  | 'benched'
  | 'idle'
  | 'baseline'
  | 'measured'
  | 'tripped';

/**
 * .what = the last read of a daemon's cpu counter: `<epoch s> <nsec>`, or null where none
 */
const getOneBaselineOfFile = (input: {
  path: string;
}): { atS: number; nsec: number } | null => {
  if (!existsSync(input.path)) return null;
  const found = /^(\d+) (\d+)$/.exec(readFileSync(input.path, 'utf-8').trim());
  return found ? { atS: Number(found[1]), nsec: Number(found[2]) } : null;
};

/**
 * .what = read the cpu each live daemon spent since the last poll, and bench any that trips
 * .why = a daemon never exits, so its `ExecStopPost` never fires; a timer reads its cgroup on an
 *   interval instead, and each read is one entry in the same ledger
 *
 * .note = the rate is cpu ms per wall minute where the line declares `cost.pute.cpu.per.min`,
 *   else cpu ms per poll interval against `cost.pute.cpu`
 * .note = the baseline sits at `<quarantine dir>/poll/<key>`, written by tmp + rename
 * .note = a poll entry has no wall (-1): a daemon's wall is its uptime, never a cost
 */
export const genMechUnitPoll = (
  input: {
    lines: MechUnitLine[];
    ledgerDir: string;
    quarantineDir: string;
    pollIntervalS: number;
    nowS: number;
  },
  context: { systemctl: MechSystemctl },
): Array<{ key: string; outcome: MechUnitPollOutcome }> =>
  input.lines
    .filter((line) => line.kind === 'daemon')
    .map((line): { key: string; outcome: MechUnitPollOutcome } => {
      const pollDir = join(input.quarantineDir, 'poll');
      const baselinePath = join(pollDir, line.key);

      // a benched daemon is stopped again, never read
      if (existsSync(join(input.quarantineDir, 'tools', `${line.key}.json`))) {
        setMechUnitBenched({ line, isNoBlock: false }, context);
        return { key: line.key, outcome: 'benched' };
      }

      // a daemon not live has no rate
      const props = asSystemdPropsOfShow({
        text: context.systemctl({
          args: ['show', '-p', 'ActiveState,CPUUsageNSec', line.unit],
        }).stdout,
      });
      const nsecText = props.CPUUsageNSec ?? '';
      if (props.ActiveState !== 'active' || !/^\d+$/.test(nsecText)) {
        rmSync(baselinePath, { force: true });
        return { key: line.key, outcome: 'idle' };
      }

      // this read becomes the next baseline
      const nsec = Number(nsecText);
      const prior = getOneBaselineOfFile({ path: baselinePath });
      mkdirSync(pollDir, { recursive: true });
      const baselineTemp = `${baselinePath}.tmp.${process.pid}`;
      writeFileSync(baselineTemp, `${input.nowS} ${nsec}\n`);
      renameSync(baselineTemp, baselinePath);
      const isRateRead =
        prior !== null && nsec >= prior.nsec && input.nowS > prior.atS;
      if (!prior || !isRateRead) return { key: line.key, outcome: 'baseline' };

      // the rate, against the bound the line declares for it
      const elapsedS = input.nowS - prior.atS;
      const spentMs = Math.floor((nsec - prior.nsec) / 1_000_000);
      const isPerMinute = line.cpuPerMinute !== null;
      const rate = Math.floor(
        (spentMs * (isPerMinute ? 60 : input.pollIntervalS)) / elapsedS,
      );
      const verdict = genMechUnitVerdictOfRun(
        {
          line: { ...line, cpu: line.cpuPerMinute ?? line.cpu, wall: null },
          run: { cpu: rate, wall: -1, exit: 0, isTimeout: false },
          event: 'unit.poll',
          ledgerDir: input.ledgerDir,
          quarantineDir: input.quarantineDir,
          isNoBlock: false,
          nowS: input.nowS,
        },
        context,
      );
      return {
        key: line.key,
        outcome: verdict.isBenched ? 'tripped' : 'measured',
      };
    });
