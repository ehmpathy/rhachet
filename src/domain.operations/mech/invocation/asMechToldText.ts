import { asTreeNodeLines, type TreeNode } from '@src/utils/asTreeNodeLines';

/**
 * .what = what a caller is told of one invocation: what came of it, which skill on which trigg, and the rest
 * .why = each text of an invocation opens the same way, whatever it goes on to say
 */
export const asMechToldText = (input: {
  head: string;
  skill: string;
  trigg: string;
  nodes: TreeNode[];
}): string =>
  [
    input.head,
    ...asTreeNodeLines({
      nodes: [
        `skill = ${input.skill}`,
        `trigg = ${input.trigg}`,
        ...input.nodes,
      ],
      indent: '   ',
    }),
    '',
  ].join('\n');
