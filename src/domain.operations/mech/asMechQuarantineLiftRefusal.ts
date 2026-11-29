import type { MechQuarantineMarker } from '@src/domain.objects/MechQuarantineMarker';

import type { MechRecordLine } from './asMechRecordLines';
import type { MechTrialRun } from './asMechTrialRunOfMeasure';

/**
 * .what = why a lift of a quarantine marker is refused
 *
 * - `trial-refused` = the line re-tripped in one window of a release by trial; only a plain lift
 *   may lift it again
 * - `no-line`       = no compiled line names the key, so no trial can read its bounds
 * - `under-breach`  = a trial of fewer runs than the breach that benched the line proves naught
 * - `trial-over`    = a run of the trial broke a bound, so the marker stays
 */
export type MechQuarantineLiftRefusal =
  | { reason: 'trial-refused' }
  | { reason: 'no-line' }
  | { reason: 'under-breach'; breachRuns: number }
  | { reason: 'trial-over'; runIndex: number; run: MechTrialRun };

/**
 * .what = the refusal a lift meets before it touches aught, or null where it may proceed
 * .why = one owner of the lift's preconditions, read by the plan and the apply alike, so no
 *   caller can lift a marker the rules forbid
 */
export const asMechQuarantineLiftRefusal = (input: {
  marker: MechQuarantineMarker;
  line: MechRecordLine | null;
  how: { kind: 'plain' } | { kind: 'trial'; runs: number };
}): MechQuarantineLiftRefusal | null => {
  if (input.how.kind === 'plain') return null;
  if (input.marker.trialRefused) return { reason: 'trial-refused' };
  if (!input.line) return { reason: 'no-line' };
  const breachRuns = input.marker.breachRuns;
  if (breachRuns !== null && input.how.runs < breachRuns)
    return { reason: 'under-breach', breachRuns };
  return null;
};
