import type { MechUnitLine } from './asMechUnitLinesOfFiles';
import { asMechUnitTimerOfLine } from './asMechUnitTimerOfLine';

/**
 * .what = the unit line a systemd unit name belongs to: its service, or the timer that starts it
 * .why = systemd names the unit that stopped (`%n`); the strike, the census and the release find
 *   the line by it
 *
 * .note = the timer is the line's `timer:`, else the timer of the service's base name, as the
 *   bench and the release name it
 * .note = null where no line names the unit: an unpriced unit is never measured
 */
export const asMechUnitLineOfName = (input: {
  lines: MechUnitLine[];
  unit: string;
}): MechUnitLine | null =>
  input.lines.find(
    (line) =>
      line.unit === input.unit ||
      asMechUnitTimerOfLine({ line }) === input.unit,
  ) ?? null;
