import type { MechScope } from '@src/domain.objects/mech/MechScope';
import type { TreeNode } from '@src/utils/asTreeNodeLines';

/**
 * .what = what a report says where it found no invocation
 * .why = a span that is too short, or a scope that is too narrow, looks just like a quiet box
 *
 * .note = the first line of each report names the wider scope already, so the span alone is told here
 */
export const asMechReportNoneNodes = (input: {
  scope: MechScope;
}): TreeNode[] => [
  `no invocation is on record ${input.scope.kind === 'grove' ? '' : 'here '}in that span · --since P30D looks further back`,
];
