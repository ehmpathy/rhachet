import { toMilliseconds } from 'iso-time';

import type { MechQuarantineMarker } from '@src/domain.objects/MechQuarantineMarker';

import {
  asMechQuarantineLiftRefusal,
  isMechUnitLine,
  type MechQuarantineLiftRefusal,
} from './asMechQuarantineLiftRefusal';
import type { MechRecordLine } from './asMechRecordLines';
import { asMechTripGateOfLine } from './asMechTripGateOfLine';
import { delMechQuarantineMarker } from './delMechQuarantineMarker';
import type { MechSystemctl } from './getOneMechSystemctl';
import {
  getOneMechTrialOutcome,
  type MechTrialOutcome,
} from './getOneMechTrialOutcome';
import { setMechUnitReleased } from './setMechUnitReleased';

/**
 * .what = the outcome of one lift: lifted (with the unit's read-back, or the trial it passed), or
 *   refused with its reason
 */
export type MechQuarantineLiftOutcome =
  | {
      kind: 'lifted';
      enabled: string | null;
      trial: MechTrialOutcome | null;
    }
  | {
      kind: 'refused';
      refusal: MechQuarantineLiftRefusal;
      trial: MechTrialOutcome | null;
    };

/**
 * .what = lift one quarantine marker, in the one order the rules allow
 * .why = a marker is the bench; to lift it blind would run a line the rules still forbid, so the
 *   preconditions, the unmask of a unit, and the trial all sit behind this one write path
 *
 * .note = a unit is unmasked first; its marker goes only once the unmask took
 * .note = a trial lifts the marker only where every run is under every bound; its release window
 *   is the marker's breach window, else the line's trip gate
 * .note = a refusal touches naught: the marker, the strikes and the unit stay as they were
 */
export const setMechQuarantineLifted = (
  input: {
    quarantineDir: string;
    marker: MechQuarantineMarker;
    line: MechRecordLine | null;
    how:
      | { kind: 'plain' }
      | { kind: 'trial'; runs: number; payloadPath: string; repoPath: string };
    nowS: number;
  },
  context: {
    systemctl: MechSystemctl | null;
    getTrialOutcome?: typeof getOneMechTrialOutcome;
  },
): MechQuarantineLiftOutcome => {
  // the preconditions
  const refusal = asMechQuarantineLiftRefusal(input);
  if (refusal) return { kind: 'refused', refusal, trial: null };

  // a plain lift: the unit unmasked first, where one runs it
  if (input.how.kind === 'plain') {
    const released =
      input.line && isMechUnitLine(input.line) && context.systemctl
        ? setMechUnitReleased(
            { line: input.line },
            { systemctl: context.systemctl },
          )
        : null;
    if (released?.isMasked)
      return {
        kind: 'refused',
        refusal: { reason: 'still-masked', enabled: released.enabled },
        trial: null,
      };
    delMechQuarantineMarker({
      quarantineDir: input.quarantineDir,
      key: input.marker.key,
      nowS: input.nowS,
      releasedBy: { kind: 'plain' },
    });
    return { kind: 'lifted', enabled: released?.enabled ?? null, trial: null };
  }

  // a lift by trial: every run under every bound, else the marker stays
  const line = input.line;
  if (!line)
    return { kind: 'refused', refusal: { reason: 'no-line' }, trial: null };
  const trial = (context.getTrialOutcome ?? getOneMechTrialOutcome)({
    command: line.command,
    bounds: { cpu: line.cpu, wall: line.wall },
    runs: input.how.runs,
    payloadPath: input.how.payloadPath,
    repoPath: input.how.repoPath,
  });
  const runIndex = trial.runs.findIndex((run) => run.over !== null);
  const run = trial.runs[runIndex];
  if (run)
    return {
      kind: 'refused',
      refusal: { reason: 'trial-over', runIndex, run },
      trial,
    };
  delMechQuarantineMarker({
    quarantineDir: input.quarantineDir,
    key: input.marker.key,
    nowS: input.nowS,
    releasedBy: {
      kind: 'trial',
      windowS:
        input.marker.breachWindow === null
          ? asMechTripGateOfLine({ line }).windowS
          : toMilliseconds(input.marker.breachWindow) / 1000,
    },
  });
  return { kind: 'lifted', enabled: null, trial };
};
