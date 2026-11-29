import type { MechQuarantineMarker } from '@src/domain.objects/MechQuarantineMarker';

import type { MechRecordLine } from './asMechRecordLines';
import type { MechTrialRun } from './asMechTrialRunOfMeasure';
import type { MechUnitLine } from './asMechUnitLinesOfFiles';

/**
 * .what = why a lift of a quarantine marker is refused
 *
 * - `trial-on-unit` = a trial runs a hook against a payload; a cron or a daemon has none
 * - `unit-without-line` = no mech.yml line names the unit of a cron or daemon marker, so a lift
 *   could not unmask it; to drop the marker alone would leave a mask no verb can find
 * - `trial-refused` = the line re-tripped in one window of a release by trial; only a plain lift
 *   may lift it again
 * - `no-line`       = no compiled line names the key, so no trial can read its bounds
 * - `under-breach`  = a trial of fewer runs than the breach that benched the line proves naught
 * - `still-masked`  = the unit is still masked after the unmask, so its marker stays
 * - `trial-over`    = a run of the trial broke a bound, so the marker stays
 */
export type MechQuarantineLiftRefusal =
  | { reason: 'trial-on-unit' }
  | { reason: 'unit-without-line' }
  | { reason: 'trial-refused' }
  | { reason: 'no-line' }
  | { reason: 'under-breach'; breachRuns: number }
  | { reason: 'still-masked'; enabled: string }
  | { reason: 'trial-over'; runIndex: number; run: MechTrialRun };

/**
 * .what = whether a marker benches a unit (a cron or a daemon), never a hook
 * .why = one test of "is a unit" for the lift, read off the marker's own kind
 */
export const isMechQuarantineMarkerOfUnit = (input: {
  marker: MechQuarantineMarker;
}): boolean => input.marker.kind === 'cron' || input.marker.kind === 'daemon';

/**
 * .what = whether a line names a unit of its own, as a cron or daemon line does
 */
export const isMechUnitLine = (line: MechRecordLine): line is MechUnitLine =>
  'unit' in line && 'kind' in line;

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
  const isUnit = isMechQuarantineMarkerOfUnit({ marker: input.marker });
  if (isUnit && input.how.kind === 'trial') return { reason: 'trial-on-unit' };
  if (isUnit && !(input.line && isMechUnitLine(input.line)))
    return { reason: 'unit-without-line' };
  if (input.how.kind === 'plain') return null;
  if (input.marker.trialRefused) return { reason: 'trial-refused' };
  if (!input.line) return { reason: 'no-line' };
  const breachRuns = input.marker.breachRuns;
  if (breachRuns !== null && input.how.runs < breachRuns)
    return { reason: 'under-breach', breachRuns };
  return null;
};
