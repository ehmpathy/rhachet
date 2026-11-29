import { asMechUnitLineOfName } from './asMechUnitLineOfName';
import type { MechUnitLine } from './asMechUnitLinesOfFiles';
import { asMechUnitRunOfShow } from './asMechUnitRunOfShow';
import type { MechSystemctl } from './getOneMechSystemctl';
import { isMechLineBenched } from './isMechLineBenched';
import { setMechUnitBenched } from './setMechUnitBenched';
import {
  type getOneMechHostLoad,
  setMechUnitRunJudged,
} from './setMechUnitRunJudged';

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
  context: {
    systemctl: MechSystemctl;
    getHostLoad?: typeof getOneMechHostLoad;
  },
): {
  outcome: 'unpriced' | 'benched' | 'measured' | 'tripped';
  key: string | null;
} => {
  // the line that prices this unit
  const line = asMechUnitLineOfName({ lines: input.lines, unit: input.unit });
  if (!line) return { outcome: 'unpriced', key: null };

  // a stop the bench itself sent is no run; a safety unit is never benched, so each run is measured
  // .note = the bench is set again, idempotently: a unit that runs while its marker stands (an
  //   unmask that landed while its marker stayed) converges to the mask the marker implies
  if (isMechLineBenched({ line, quarantineDir: input.quarantineDir })) {
    setMechUnitBenched({ line, isNoBlock: true }, context);
    return { outcome: 'benched', key: line.key };
  }

  // the run, from the unit's own accounts, then its verdict
  const run = asMechUnitRunOfShow({
    text: context.systemctl({
      args: ['show', '-p', SHOW_KEYS_OF_RUN, input.unit],
    }).stdout,
  });
  const verdict = setMechUnitRunJudged(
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
