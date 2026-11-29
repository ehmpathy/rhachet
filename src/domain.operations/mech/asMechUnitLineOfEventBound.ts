import type { MechUnitLine } from './asMechUnitLinesOfFiles';

/**
 * .what = the line as its trip reads it for one event: a poll judges a daemon's rate against its
 *   per-minute bound and has no wall; a stop judges the run's total against the line as written
 * .why = one owner of which bound judges which event, so a caller passes the line as declared and
 *   the receipt never records a bound the human did not write
 */
export const asMechUnitLineOfEventBound = (input: {
  line: MechUnitLine;
  event: 'unit.stop' | 'unit.poll';
}): MechUnitLine => {
  if (input.event === 'unit.stop') return input.line;
  return {
    ...input.line,
    cpu: input.line.cpuPerMinute ?? input.line.cpu,
    wall: null,
  };
};
