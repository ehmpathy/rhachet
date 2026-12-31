import { ConstraintError } from 'helpful-errors';

import type { RoleRegistry } from '@src/domain.objects/RoleRegistry';
import { asTreeNodeLines, type TreeNode } from '@src/utils/asTreeNodeLines';

import { findRolesWithBootFaults } from './findRolesWithBootFaults';
import { findRolesWithMechManifestFaults } from './findRolesWithMechManifestFaults';
import { findRolesWithPlainHooks } from './findRolesWithPlainHooks';

/**
 * .what = refuses a package whose roles have a fault that a repo could only live with, with every fault of
 *   every role at once (`[g008]`)
 * .why = a repo that uses a package can't fix it, and is never stopped by it. so its author is told, here,
 *   where each fault costs one edit, and in one build rather than ten
 */
export const assertRegistryRolesSound = (input: {
  registry: RoleRegistry;
  rhachet: { version: string };
}): void => {
  const { registry } = input;
  const hooksPlain = findRolesWithPlainHooks({ registry });
  const faults = [
    ...findRolesWithBootFaults({ registry }),
    ...hooksPlain,
    ...findRolesWithMechManifestFaults(input),
  ];
  if (faults.length === 0) return;

  // by role, then by place, so what is said twice of one place is read once
  const nodes = registry.roles.flatMap(({ slug }): TreeNode[] => {
    const own = faults.filter(({ role }) => role === slug);
    if (own.length === 0) return [];
    const places = [...new Set(own.flatMap(({ place }) => [place]))];
    return [
      {
        text: slug,
        below: Array.from(places, (place) => ({
          text: place,
          below: own.flatMap((one) => (one.place === place ? [one.what] : [])),
        })),
      },
    ];
  });

  // the fact that most who wrote a plain command lacked goes first
  const count = new Set(
    faults.flatMap(({ role, place }) => [`${role} ${place}`]),
  ).size;
  throw new ConstraintError(
    [
      `this package can't be released yet, by ${count} ${count === 1 ? 'fault' : 'faults'} in ${nodes.length} ${nodes.length === 1 ? 'role' : 'roles'}`,
      ...asTreeNodeLines({
        nodes: [
          ...(hooksPlain.length
            ? [
                'inside a hook, `rhx <skill>` costs what `bash <file>` costs, since the same file is run either way. and a skill has a name, so its budget can ship with it',
              ]
            : []),
          ...nodes,
        ],
        indent: '   ',
      }),
    ].join('\n'),
  );
};
