import type { MechTriggInstalled } from '@src/domain.objects/mech/MechTriggInstalled';
import { asRoleRefOfSlashed } from '@src/domain.operations/mech/address/asRoleRefOfSlashed';
import { asTriggOfAddress } from '@src/domain.operations/mech/address/asTriggOfAddress';
import { asFieldsOfTsvLine } from '@src/infra/tsv/asFieldsOfTsvLine';

/**
 * .what = a unit's text → the triggs it is for; none where it names none
 * .why = the way back from `asMechTriggLine`
 *
 * .note = a line that a hand cut short is passed over: what it named is then installed no more, and an init has it anew
 */
export const asMechTriggsOfUnitText = (input: {
  text: string;
}): MechTriggInstalled[] => {
  const [, section = ''] = input.text.split(/^\[X-Rhachet\]$/m);
  const address = /^Address=(.*)$/m.exec(section)?.[1] ?? '';
  const { trigg } = asTriggOfAddress({ address });
  if (trigg?.kind !== 'cron' && trigg?.kind !== 'sock') return [];
  const { kind } = trigg;
  return [...section.matchAll(/^Trigg=(.*)$/gm)].flatMap(
    ([, line = '']): MechTriggInstalled[] => {
      const [trigg8, slashed, skill, filter8, call8, carrier] =
        asFieldsOfTsvLine({ line });
      const role = asRoleRefOfSlashed({ slashed: slashed ?? '' });
      if (!trigg8 || !role || !skill || !filter8 || !call8) return [];
      if (carrier !== 'tree' && carrier !== 'clone') return [];
      return [
        {
          trigg8,
          trigg: address,
          kind,
          role,
          skill,
          call8,
          filter8: filter8 === '-' ? null : filter8,
          carrier,
        },
      ];
    },
  );
};
