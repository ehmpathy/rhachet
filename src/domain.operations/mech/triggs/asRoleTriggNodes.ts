import { asMechCallLines } from '@src/domain.operations/mech/text/asMechCallLines';
import type { TreeNode } from '@src/utils/asTreeNodeLines';

import { asRoleTriggTexts } from './asRoleTriggTexts';
import type { RoleTriggFound } from './getAllRoleTriggsOfRepo';

/**
 * .what = triggs → a branch per address, with each skill that runs there below it
 *
 * .note = its call is told where its name alone doesn't say which one it is: of two alike, and of a hash
 */
export const asRoleTriggNodes = (input: {
  triggs: RoleTriggFound[];

  /** what else there is to say of an address, above its skills: its ticks, or its socket */
  asNotes: (address: string) => string[];
}): TreeNode[] => {
  const { triggs } = input;
  const addresses = [...new Set(triggs.flatMap((one) => [one.trigg]))];
  return addresses.flatMap((address) => {
    const own = triggs.filter((one) => one.trigg === address);
    return [
      {
        text: address,
        below: [
          ...input.asNotes(address),
          ...own.flatMap((found): TreeNode[] => {
            const { skill, lack, invoke } = found;
            const text = [skill ?? invoke, ...asRoleTriggTexts({ found })].join(
              ' · ',
            );
            const twins = own.filter((one) => one.skill === skill);
            return [
              {
                text,
                below: [
                  ...(skill && twins.length > 1
                    ? [`its call = ${invoke}`]
                    : asMechCallLines({ skill, call: invoke })),
                  ...(lack ? [lack] : []),
                ],
              },
            ];
          }),
        ],
      },
    ];
  });
};
