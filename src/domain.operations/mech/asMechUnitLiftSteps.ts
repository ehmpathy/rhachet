import type { MechUnitLine } from './asMechUnitLinesOfFiles';
import { asMechUnitTimerOfLine } from './asMechUnitTimerOfLine';

/**
 * .what = the steps a lift of a unit's marker takes, in the order `setMechQuarantineLifted` runs
 *   them
 * .why = the plan names what the apply will do; one leaf keeps the two in step
 *
 * .note = a cron gets its timer started; a daemon gets its service restarted (`setMechUnitReleased`)
 * .note = a marker whose line no mech.yml declares names no unit: only the marker is lifted
 */
export const asMechUnitLiftSteps = (input: {
  key: string;
  line: MechUnitLine | null;
}): string[] => {
  if (!input.line)
    return [
      `lift ${input.key} (no mech.yml line names its unit, so naught is unmasked)`,
    ];
  const timer = asMechUnitTimerOfLine({ line: input.line });
  return [
    `unmask ${input.line.unit} and ${timer}`,
    input.line.kind === 'cron'
      ? `start ${timer}`
      : `restart ${input.line.unit}`,
    `lift ${input.key} (clear its strikes and its marker)`,
  ];
};
