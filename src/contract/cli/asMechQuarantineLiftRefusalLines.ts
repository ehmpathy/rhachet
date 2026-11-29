import type { MechQuarantineLiftRefusal } from '@src/domain.operations/mech/asMechQuarantineLiftRefusal';
import { asMechTrialRefusalWords } from '@src/domain.operations/mech/asMechTrialRefusalWords';

/**
 * .what = the stderr lines of one refused lift, each with the fix it names
 * .why = the domain owns why a lift is refused; the cli owns how a human reads it
 */
export const asMechQuarantineLiftRefusalLines = (input: {
  refusal: MechQuarantineLiftRefusal;
  key: string;
  kind: string;
  unit: string | null;
  trialRuns: number | null;
  bounds: { cpu: number | null; wall: number | null };
}): string[] => {
  const liftPlain = `\`rhx roles mech quarantine del --mech ${input.key} --mode apply\``;
  const refusal = input.refusal;
  if (refusal.reason === 'trial-on-unit')
    return [
      `✋ ConstraintError: ${input.key} is a ${input.kind}, and a trial runs only a hook`,
      `   └─ fix: cure the cost, then lift it plainly with ${liftPlain}`,
    ];
  if (refusal.reason === 'unit-without-line')
    return [
      `✋ ConstraintError: ${input.key} is a ${input.kind}, yet no mech.yml line names its unit, so a lift could not unmask it`,
      '   ├─ the marker stays, so the mask stays findable',
      '   └─ fix: restore its line in mech.yml, run `rhx init --hooks`, then retry; or find the mask via `systemctl --user list-unit-files --state=masked`',
    ];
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
  if (refusal.reason === 'still-masked')
    return [
      `✋ ConstraintError: ${input.unit} is still masked after the unmask, so its marker stays`,
      `   ├─ is-enabled = ${refusal.enabled}`,
      `   └─ fix: read \`systemctl --user status ${input.unit}\`, unmask it by hand, then retry`,
    ];
  return [
    `✋ ConstraintError: trial refused: run ${refusal.runIndex + 1} ${asMechTrialRefusalWords({ run: refusal.run, bounds: input.bounds })}`,
    `   ├─ mech = ${input.key}`,
    '   ├─ the marker stays',
    '   └─ fix: cure the cost, then retry the trial',
  ];
};
