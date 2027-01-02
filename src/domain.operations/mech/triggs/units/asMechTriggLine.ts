import type { MechTriggInstalled } from '@src/domain.objects/mech/MechTriggInstalled';
import { asTsvLine } from '@src/infra/tsv/asTsvLine';

/**
 * .what = the line of a unit's own text that names one trigg it is for
 * .why = a unit says by itself what it runs and how that was declared, so a checkout that hasn't it any more
 *   is told from one that has it changed (F266)
 */
export const asMechTriggLine = (input: {
  installed: MechTriggInstalled;
}): string => {
  const { trigg8, role, skill, filter8, call8, carrier } = input.installed;
  return `Trigg=${asTsvLine({
    fields: [
      trigg8,
      `${role.repo}/${role.role}`,
      skill,
      filter8 ?? '-',
      call8,
      carrier,
    ],
  })}`;
};
