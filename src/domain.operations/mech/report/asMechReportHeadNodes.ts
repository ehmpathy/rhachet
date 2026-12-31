import { asDurationInWords } from 'iso-time';

import type { MechScope } from '@src/domain.objects/mech/MechScope';
import type { TreeNode } from '@src/utils/asTreeNodeLines';

import type { MechReportSpan } from './getOneMechReportSpan';

/**
 * .what = the lines each report opens with: which worktree, which span, and how far back the ledger goes
 * .why = whoever reads a figure has to know what it is a figure of
 */
export const asMechReportHeadNodes = (input: {
  scope: MechScope;
  span: MechReportSpan;
}): TreeNode[] => {
  const { scope, span } = input;
  return [
    scope.kind === 'grove'
      ? 'scope = grove, every worktree on this box'
      : `scope = tree, ${scope.tree} · --scope grove reads every one on this box`,
    `span = ${asDurationInWords(span.span)}, since ${span.since}`,
    ...(span.shortFrom === null
      ? []
      : [
          `the ledger goes back to ${span.shortFrom} alone, so this is a part of that span`,
        ]),
  ];
};
