import type { MechTrialRun } from './asMechTrialRunOfMeasure';

/**
 * .what = what a trial run that went over its line spent, in the words of the refusal
 * .why = a refused trial names the bound the run broke, so the author knows which cost to cure
 */
export const asMechTrialRefusalWords = (input: {
  run: MechTrialRun;
  bounds: { cpu: number | null; wall: number | null };
}): string => {
  if (input.run.over === 'timeout') return 'ran past its timeout';
  if (input.run.over === 'wall')
    return `spent wall ${input.run.wall} ms against a line of ${input.bounds.wall}`;
  return `spent cpu ${input.run.cpu} ms against a line of ${input.bounds.cpu}`;
};
