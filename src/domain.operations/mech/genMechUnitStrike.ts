import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { asMechUnitLineOfName } from './asMechUnitLineOfName';
import type { MechUnitLine } from './asMechUnitLinesOfFiles';
import { asMechUnitRunOfShow } from './asMechUnitRunOfShow';
import { genMechUnitVerdictOfRun } from './genMechUnitVerdictOfRun';
import type { MechSystemctl } from './getOneMechSystemctl';

/**
 * .what = the keys systemd reports for the run of a unit that just ended
 */
const SHOW_KEYS_OF_RUN = [
  'CPUUsageNSec',
  'ExecMainStartTimestampMonotonic',
  'ExecMainExitTimestampMonotonic',
  'ExecMainCode',
  'ExecMainStatus',
  'Result',
].join(',');

/**
 * .what = measure the run of a unit that just ended, and bench it where its line trips
 * .why = the `ExecStopPost` of each priced unit calls this, so each run of a cron or a daemon is
 *   read the moment it ends, from the unit's own cgroup accounts
 *
 * .note = `unpriced`: no line names the unit; naught is read or written
 * .note = `benched`: a marker already stands, so this stop is the bench itself, never a run; no
 *   entry, no second trip
 * .note = `measured`: an entry was written and the line is within its gate; `tripped`: the entry
 *   tripped the line, and the unit is benched
 * .note = the stop inside `ExecStopPost` is `--no-block`, since a waited stop would wait on itself
 */
export const genMechUnitStrike = (
  input: {
    unit: string;
    lines: MechUnitLine[];
    ledgerDir: string;
    quarantineDir: string;
    nowS: number;
  },
  context: { systemctl: MechSystemctl },
): {
  outcome: 'unpriced' | 'benched' | 'measured' | 'tripped';
  key: string | null;
} => {
  // the line that prices this unit
  const line = asMechUnitLineOfName({ lines: input.lines, unit: input.unit });
  if (!line) return { outcome: 'unpriced', key: null };

  // a stop the bench itself sent is no run
  const markerPath = join(input.quarantineDir, 'tools', `${line.key}.json`);
  if (existsSync(markerPath)) return { outcome: 'benched', key: line.key };

  // the run, from the unit's own accounts, then its verdict
  const run = asMechUnitRunOfShow({
    text: context.systemctl({
      args: ['show', '-p', SHOW_KEYS_OF_RUN, input.unit],
    }).stdout,
  });
  const verdict = genMechUnitVerdictOfRun(
    {
      line,
      run,
      event: 'unit.stop',
      ledgerDir: input.ledgerDir,
      quarantineDir: input.quarantineDir,
      isNoBlock: true,
      nowS: input.nowS,
    },
    context,
  );
  return {
    outcome: verdict.isBenched ? 'tripped' : 'measured',
    key: line.key,
  };
};
