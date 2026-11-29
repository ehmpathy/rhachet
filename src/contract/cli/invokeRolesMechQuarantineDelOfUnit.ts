import type { MechQuarantineMarker } from '@src/domain.objects/MechQuarantineMarker';
import { getEpochSecondsOfNow } from '@src/domain.operations/mech/getEpochSecondsOfNow';

import { asBranchesOfItems } from './asBranchesOfItems';
import { asMechQuarantineLiftRefusalLines } from './asMechQuarantineLiftRefusalLines';
import { getOneMechUnitScene } from './getOneMechUnitScene';

/**
 * .what = the unit arm of `roles mech quarantine del`: unmask a benched unit, then lift its marker
 * .why = one verb lifts every marker (case=7); `setMechQuarantineLifted` owns the order and the
 *   refusals, and this arm renders the plan and the outcome
 *
 * .note = a trial runs a hook against a payload; a unit has none, so `--trial` is refused
 * .note = a marker whose line no mech.yml declares names no unit: only the marker is lifted
 * .note = an unmask that did not take is refused with exit 2, and the marker stays
 */
export const invokeRolesMechQuarantineDelOfUnit = async (input: {
  marker: MechQuarantineMarker;
  header: string;
  mode: 'plan' | 'apply';
  trial: number | null;
  quarantineDir: string;
  refuse: (lines: string[]) => void;
}): Promise<void> => {
  const [
    { asMechQuarantineLiftRefusal },
    { asMechUnitLiftSteps },
    { setMechQuarantineLifted },
  ] = await Promise.all([
    import('@src/domain.operations/mech/asMechQuarantineLiftRefusal'),
    import('@src/domain.operations/mech/asMechUnitLiftSteps'),
    import('@src/domain.operations/mech/setMechQuarantineLifted'),
  ]);
  const key = input.marker.key;
  const refusalLinesOf = (
    refusal: Parameters<typeof asMechQuarantineLiftRefusalLines>[0]['refusal'],
    unit: string | null,
  ): string[] =>
    asMechQuarantineLiftRefusalLines({
      refusal,
      key,
      kind: input.marker.kind,
      unit,
      trialRuns: input.trial,
      bounds: { cpu: null, wall: null },
    });

  // a trial is refused before the unit scene is read, since a unit has no payload to run
  if (input.trial !== null)
    return input.refuse(refusalLinesOf({ reason: 'trial-on-unit' }, null));

  const scene = await getOneMechUnitScene();
  if (!scene) {
    process.exitCode = 2;
    return;
  }
  const line = scene.lines.find((one) => one.key === key) ?? null;

  // the preconditions, once the line is read: the plan refuses what the apply would
  const refusal = asMechQuarantineLiftRefusal({
    marker: input.marker,
    line,
    how: { kind: 'plain' },
  });
  if (refusal) return input.refuse(refusalLinesOf(refusal, null));

  // the plan
  if (input.mode === 'plan') {
    [
      input.header,
      '   └─ plan',
      ...asBranchesOfItems({
        items: [
          ...asMechUnitLiftSteps({ key, line }),
          '--mode apply runs these, in order',
        ],
        empty: '',
        isLastSection: true,
      }),
    ].forEach((one) => console.log(one));
    return;
  }

  // the lift: the unmask first, the marker only once it took
  const outcome = setMechQuarantineLifted(
    {
      quarantineDir: input.quarantineDir,
      marker: input.marker,
      line,
      how: { kind: 'plain' },
      nowS: getEpochSecondsOfNow(),
    },
    { systemctl: scene.systemctl },
  );
  if (outcome.kind === 'refused')
    return input.refuse(refusalLinesOf(outcome.refusal, line?.unit ?? null));
  [
    input.header,
    '   └─ lifted',
    ...asBranchesOfItems({
      items: [
        `${key} (strikes cleared)`,
        ...(outcome.enabled === null
          ? []
          : [`is-enabled = ${outcome.enabled}`]),
      ],
      empty: '',
      isLastSection: true,
    }),
  ].forEach((one) => console.log(one));
};
