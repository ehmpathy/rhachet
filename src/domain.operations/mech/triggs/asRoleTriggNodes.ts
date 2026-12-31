import type { TreeNode } from '@src/utils/asTreeNodeLines';

import type { RoleTriggFound } from './getAllRoleTriggsOfRepo';

/**
 * .what = a trigg, in the words a list has for it: for which events, and what keeps it from a run here
 *
 * .note = its role is told only where that isn't the role of its skill
 */
export const asRoleTriggTexts = (input: {
  found: RoleTriggFound;
}): string[] => {
  const { filter, role, skill, carrier } = input.found;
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
 * .what = triggs → a branch per address, with each skill that runs there below it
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
                    : []),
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
