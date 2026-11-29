/**
 * .what = one measured run of a trial, net of the baseline
 */
export interface MechTrialRun {
  cpu: number;
  wall: number;
  over: 'cpu' | 'wall' | 'timeout' | null;
}

/**
 * .what = whether a net wall time breaks the line: past 5 times the line at any load, or past
 *   the line while the box has a free core
 * .why = a loaded box slows every process, so a wall overrun counts there only when gross
 */
const isMechTrialWallOver = (input: {
  wall: number;
  bound: number | null;
  isBoxLoaded: boolean;
}): boolean => {
  if (input.bound === null) return false;
  if (input.wall > 5 * input.bound) return true;
  return input.wall > input.bound && !input.isBoxLoaded;
};

/**
 * .what = one trial run, judged on its line: the net cpu and wall, and which bound it broke
 * .why = a release by trial lifts a line only when every run sits within it (case=7 [t2], [t3])
 *
 * .note = net = the measure less the baseline median, floored at 0
 * .note = a timeout or a kill is over first; then cpu past its line; then wall (see above)
 */
export const asMechTrialRunOfMeasure = (input: {
  measured: { cpu: number; wall: number; isTimeout: boolean };
  baseline: { cpu: number; wall: number };
  bounds: { cpu: number | null; wall: number | null };
  isBoxLoaded: boolean;
}): MechTrialRun => {
  const cpu = Math.max(0, input.measured.cpu - input.baseline.cpu);
  const wall = Math.max(0, input.measured.wall - input.baseline.wall);
  if (input.measured.isTimeout) return { cpu, wall, over: 'timeout' };
  if (input.bounds.cpu !== null && cpu > input.bounds.cpu)
    return { cpu, wall, over: 'cpu' };
  const isWallOver = isMechTrialWallOver({
    wall,
    bound: input.bounds.wall,
    isBoxLoaded: input.isBoxLoaded,
  });
  return { cpu, wall, over: isWallOver ? 'wall' : null };
};
