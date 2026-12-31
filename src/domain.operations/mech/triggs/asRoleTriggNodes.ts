import type { TreeNode } from '@src/utils/asTreeNodeLines';

import type { RoleTriggFound } from './getAllRoleTriggsOfRepo';

/**
 * .what = an entry, in the words a list has for it: for which events, and what keeps it from a run here
 *
 * .note = its role is told only where that isn't the role of its skill
 */
export const asRoleTriggTexts = (input: {
  entry: RoleTriggFound;
}): string[] => {
  const { filter, role, skill, carrier } = input.entry;
  const isOfPeer =
    role !== null &&
    !skill?.includes(`://repo=${role.repo}/role=${role.role}/`);
  return [
    ...(filter && (filter.what !== '*' || filter.when)
      ? [
          [
            ...(filter.what === '*' ? [] : [`on ${filter.what}`]),
            ...(filter.when ? [filter.when] : []),
          ].join(', '),
        ]
      : []),
    ...(isOfPeer ? [`declared by ${role.repo}/${role.role}`] : []),
    ...(carrier === 'none'
      ? ['not run, since no actor here has its role']
      : []),
    ...(carrier === 'unread'
      ? ['not run, since .agent/actors.yml cannot be read']
      : []),
  ];
};

/**
 * .what = entries → a branch per trigg, with each skill it runs below it
 */
export const asRoleTriggNodes = (input: {
  entries: RoleTriggFound[];
}): TreeNode[] => {
  const { entries } = input;
  const triggs = [...new Set(entries.flatMap((one) => [one.trigg]))];
  return triggs.flatMap((trigg) => {
    const own = entries.filter((one) => one.trigg === trigg);
    return [
      {
        text: trigg,
        below: own.flatMap((entry): TreeNode[] => {
          const { skill, lack, invoke } = entry;
          const text = [skill ?? invoke, ...asRoleTriggTexts({ entry })].join(
            ' · ',
          );
          const twins = own.filter((one) => one.skill === skill);
          return [
            {
              text,
              below: [
                ...(skill && twins.length > 1 ? [`its call = ${invoke}`] : []),
                ...(lack ? [lack] : []),
              ],
            },
          ];
        }),
      },
    ];
  });
};
