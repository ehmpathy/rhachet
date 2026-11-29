import type { MechQuarantineLiftRefusal } from '@src/domain.operations/mech/asMechQuarantineLiftRefusal';
import { asMechTrialRefusalWords } from '@src/domain.operations/mech/asMechTrialRefusalWords';

/**
 * .what = the stderr lines of one refused lift, each with the fix it names
 * .why = the domain owns why a lift is refused; the cli owns how a human reads it
 */
export const asMechQuarantineLiftRefusalLines = (input: {
  refusal: MechQuarantineLiftRefusal;
  key: string;
  trialRuns: number | null;
  bounds: { cpu: number | null; wall: number | null };
}): string[] => {
  const liftPlain = `\`rhx roles mech quarantine del --mech ${input.key} --mode apply\``;
  const refusal = input.refusal;
  if (refusal.reason === 'trial-refused')
    return [
      `✋ ConstraintError: ${input.key} re-tripped in one window of a release by trial, so a trial cannot lift it again`,
      `   └─ fix: cure the cost, then lift it plainly with ${liftPlain}`,
    ];
  if (refusal.reason === 'no-line')
    return [
      `✋ ConstraintError: ${input.key} has no line in the compiled record, so no trial can read its bounds`,
      `   └─ fix: run \`rhx init --hooks\`, or lift it plainly with ${liftPlain}`,
    ];
  if (refusal.reason === 'under-breach')
    return [
      `✋ ConstraintError: --trial ${input.trialRuns} is under the breach of ${refusal.breachRuns} runs`,
      `   └─ fix: pass \`--trial ${refusal.breachRuns}\` or more`,
    ];
  return [
    `✋ ConstraintError: trial refused: run ${refusal.runIndex + 1} ${asMechTrialRefusalWords({ run: refusal.run, bounds: input.bounds })}`,
    `   ├─ mech = ${input.key}`,
    '   ├─ the marker stays',
    '   └─ fix: cure the cost, then retry the trial',
  ];
};
