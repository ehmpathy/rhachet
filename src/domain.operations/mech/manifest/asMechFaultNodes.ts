import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';
import type { TreeNode } from '@src/utils/asTreeNodeLines';

/**
 * .what = the faults of the manifests → a branch: where each is, what to do, and what binds till then
 * .why = a fault never stops the work, so its words are all that its author gets
 */
export const asMechFaultNodes = (input: {
  faults: MechManifestFault[];
}): TreeNode[] => {
  const { faults } = input;
  if (faults.length === 0) return [];
  return [
    {
      text: `${faults.length} ${faults.length === 1 ? 'fault' : 'faults'}`,
      below: Array.from(faults, (fault) => ({
        text: fault.line === null ? fault.file : `${fault.file}:${fault.line}`,
        below: [
          ...(fault.place ? [fault.place] : []),
          fault.what,
          `meanwhile, ${fault.binds}`,
        ],
      })),
    },
  ];
};
