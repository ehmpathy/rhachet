import type { MechScope } from '@src/domain.objects/mech/MechScope';
import type { TreeNode } from '@src/utils/asTreeNodeLines';

/**
 * .what = what a report says where it found no invocation
 * .why = a span that is too short, or a scope that is too narrow, looks just like a quiet box
 */
export const asMechReportNoneNodes = (input: {
  scope: MechScope;
}): TreeNode[] => [
  input.scope.kind === 'grove'
    ? 'no invocation is on record in that span · --since P30D looks further back'
    : 'no invocation is on record here in that span · --scope grove reads every worktree on this box, and --since P30D looks further back',
];
