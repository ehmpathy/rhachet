import type {
  MechNoticeFound,
  MechNoticeKind,
} from '@src/domain.objects/mech/MechNoticeFact';
import { asTreeNodeLines, type TreeNode } from '@src/utils/asTreeNodeLines';

import type { MechNoticeKindSpec } from './MECH_NOTICE_KINDS';

/**
 * .what = facts → one text: a tree per kind, in the order that the kinds are declared in, and then each fact that
 *   brought a text of its own; empty for none
 */
export const asMechNoticesText = (
  input: { facts: MechNoticeFound[] },
  context: {
    kinds: Record<MechNoticeKind, Pick<MechNoticeKindSpec, 'head'>>;
  },
): string => {
  // kinds with the same head are one section, and its count is of them all
  const sections = Object.entries(context.kinds)
    .flatMap(([kind, { head }]) => {
      const nodes = input.facts.flatMap(({ kind: of, said }) =>
        of === kind && said.kind === 'node' ? [said.node] : [],
      );
      return head && nodes.length > 0 ? [{ head, nodes }] : [];
    })
    .reduce<{ head: (of: { count: number }) => string; nodes: TreeNode[] }[]>(
      (all, one) => {
        const peer = all.find(({ head }) => head === one.head);
        return peer
          ? all.flatMap((section) => [
              section === peer
                ? { head: peer.head, nodes: [...peer.nodes, ...one.nodes] }
                : section,
            ])
          : [...all, one];
      },
      [],
    );
  const texts = input.facts.flatMap(({ said }) =>
    said.kind === 'text' ? [said.text.trimEnd()] : [],
  );
  return [
    ...sections.flatMap(({ head, nodes }) => [
      [
        head({ count: nodes.length }),
        ...asTreeNodeLines({ nodes, indent: '   ' }),
      ].join('\n'),
    ]),
    ...texts,
  ]
    .flatMap((text) => [`${text}\n`])
    .join('\n');
};
