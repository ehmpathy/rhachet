import { asTreeBranch } from './asTreeBranch';

/**
 * .what = one branch of a treestruct, and those below it; or words that are quoted as they are, in a frame
 *
 * .note = a frame ends its trunk, so a quote comes last among its peers
 */
export type TreeNode =
  | string
  | { text: string; below: TreeNode[] }
  | { quote: string[] };

/**
 * .what = branches, however deep → their lines
 * .why = a message whose parts vary has no index to count by hand: each part says what is below it, and
 *   the elbows and stems are drawn here
 */
export const asTreeNodeLines = (input: {
  nodes: TreeNode[];
  indent: string;
}): string[] =>
  input.nodes.flatMap((node, index) => {
    if (typeof node === 'object' && 'quote' in node)
      return ['├─', '│', ...node.quote.flatMap(asQuoted), '│', '└─'].flatMap(
        (line) => [`${input.indent}${line}`],
      );
    const { branch, stem } = asTreeBranch({ index, count: input.nodes.length });
    const { text, below } =
      typeof node === 'string' ? { text: node, below: [] } : node;
    return [
      `${input.indent}${branch} ${text}`,
      ...asTreeNodeLines({ nodes: below, indent: `${input.indent}${stem}` }),
    ];
  });

const asQuoted = (line: string): string[] => [`│  ${line}`.trimEnd()];
