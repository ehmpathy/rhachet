import { asErrorClassText } from '@src/utils/asErrorClassText';
import { asTreeNodeLines, type TreeNode } from '@src/utils/asTreeNodeLines';

/**
 * .what = one role whose hooks could not be read
 *
 * .note = `hooks`: `spared`, those it has here stay as they were; `dropped`, they go
 * .note = `packageAbsent`: the package it comes from, where that isn't installed; else null
 */
export interface HookDiscoveryFault {
  repoSlug: string;
  roleSlug: string;
  phase: 'load' | 'use' | 'find';
  error: Error;
  hooks: 'spared' | 'dropped';
  packageAbsent: string | null;
}

/**
 * .what = the tree of roles whose hooks could not be read: a header, then one branch per role
 *   with its phase and its fault. where some had their hooks left alone, two last branches say
 *   which, and name the cure
 * .why = a package that won't load costs its reader no guard, and the reader has to be told so:
 *   without it, the fault reads as if its hooks were gone
 *
 * .note = the phase names the layer that faulted, so the reader looks there
 * .note = the class rides each branch, read off its own error; the header is ours to repair, so it
 *   reads as a malfunction (`rule.require.qualified-error-headers`)
 * .note = a package that isn't installed is said so, with what binds and this repo's own install: node's words for
 *   it are a list of files, and no upgrade mends it
 */
export const asHookDiscoveryFaultLines = (input: {
  faults: HookDiscoveryFault[];
  installer: string;
}): string[] => {
  const { faults, installer } = input;
  const slugs = faults
    .filter((one) => one.hooks === 'spared' && one.packageAbsent === null)
    .flatMap((one) => [`${one.repoSlug}/${one.roleSlug}`]);
  return [
    `💥 MalfunctionError: ${faults.length} hook discovery ${faults.length === 1 ? 'error' : 'errors'}`,
    ...asTreeNodeLines({
      nodes: [
        ...faults.flatMap((fault) => [asNodeOfFault({ fault, installer })]),
        ...(slugs.length > 0
          ? [
              `hooks left as they were = ${slugs.join(', ')}`,
              `solve = rhx upgrade --roles ${slugs.join(' ')}`,
            ]
          : []),
      ],
      indent: '   ',
    }),
  ];
};

const asNodeOfFault = (input: {
  fault: HookDiscoveryFault;
  installer: string;
}): TreeNode => {
  const { fault, installer } = input;
  const { packageAbsent, roleSlug } = fault;
  const head = `✗ ${fault.repoSlug}/${roleSlug} [${fault.phase}]`;

  // the first line alone: node lists each file that asked for a module below it
  if (packageAbsent === null)
    return {
      text: head,
      below: [asErrorClassText({ error: fault.error }).split('\n')[0] ?? ''],
    };
  return {
    text: head,
    below: [
      `${packageAbsent} is not installed here`,
      ...(fault.hooks === 'spared'
        ? [
            'meanwhile, its hooks are left as they were, and those of each sound role bind',
            `solve = ${installer} install`,
          ]
        : [
            'meanwhile, it has no hooks, since package.json does not ask for it; those of each sound role bind',
            `solve = ask for it in package.json, then ${installer} install; or drop the role, by rhx init --roles -${roleSlug}`,
          ]),
    ],
  };
};
