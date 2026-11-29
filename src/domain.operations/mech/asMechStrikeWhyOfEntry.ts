import type { MechLedgerEntry } from '@src/domain.objects/MechLedgerEntry';

import type { MechRecordLine } from './asMechRecordLines';

/**
 * .what = why one run struck, or why it was excused
 */
export type MechStrikeWhy =
  | 'cpu'
  | 'wall'
  | 'cut'
  | 'cpu-loaded'
  | 'wall-loaded'
  | 'wall-waited'
  | null;

/**
 * .what = why one run of a line struck its line, or why it was excused, or null where it is under
 * .why = a busy box slows every hook; only a hook's own cost is a strike (case=6 [t1])
 *
 * .note = a cpu over the line while load1 is past the cores is `cpu-loaded`: no strike
 * .note = a wall over the line strikes past 5 times the line at any load; under that, a wall of 2
 *   times its cpu or more is `wall-waited` (the scheduler delayed it), and a box past its cores is
 *   `wall-loaded`; neither strikes
 * .note = a timeout is `cut`, a strike
 */
export const asMechStrikeWhyOfEntry = (input: {
  entry: MechLedgerEntry;
  line: MechRecordLine;
  cores: number;
}): MechStrikeWhy => {
  const { entry, line } = input;
  const isLoaded = input.cores > 0 && entry.load1 >= input.cores;
  if (entry.cut === 'timeout') return 'cut';
  if (line.cpu !== null && entry.cpu >= 0 && entry.cpu > line.cpu)
    return isLoaded ? 'cpu-loaded' : 'cpu';
  if (line.wall === null || entry.wall < 0 || entry.wall <= line.wall)
    return null;
  if (entry.wall > 5 * line.wall) return 'wall';
  if (entry.cpu >= 0 && entry.wall >= 2 * Math.max(entry.cpu, 1))
    return 'wall-waited';
  return isLoaded ? 'wall-loaded' : 'wall';
};
