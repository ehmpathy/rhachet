import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';

/**
 * .what = the faults of the manifests → the last branch of a tree: where each is, what to do, and what
 *   binds till then
 * .why = a fault never stops the work, so its words are all that its author gets
 */
export const asMechFaultsTree = (input: {
  faults: MechManifestFault[];
}): string[] => {
  const { faults } = input;
  if (faults.length === 0) return [];
  return [
    `   └─ ${faults.length} ${faults.length === 1 ? 'fault' : 'faults'}`,
    ...faults.flatMap((fault, i) => {
      const [branch, trunk] =
        i === faults.length - 1 ? ['└─', '   '] : ['├─', '│  '];
      const where =
        fault.line === null ? fault.file : `${fault.file}:${fault.line}`;
      return [
        `      ${branch} ${where}`,
        ...(fault.place ? [`      ${trunk}├─ ${fault.place}`] : []),
        `      ${trunk}├─ ${fault.what}`,
        `      ${trunk}└─ meanwhile, ${fault.binds}`,
      ];
    }),
  ];
};
