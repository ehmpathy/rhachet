import type { MechScope } from '@src/domain.objects/mech/MechScope';
import { getAllMechTreesFound } from '@src/domain.operations/mech/invocation/getAllMechTreesFound';

/**
 * .what = each worktree of a scope that a report looks for keepers' boxes in
 * .why = a box and the sums above it are looked at in the same worktrees, so no figure is of one alone
 */
export const getAllMechTreesWithBoxes = (input: {
  scope: MechScope;
}): string[] =>
  input.scope.kind === 'tree'
    ? [input.scope.tree]
    : getAllMechTreesFound().flatMap(({ tree, boxes }) =>
        boxes.length > 0 ? [tree] : [],
      );
