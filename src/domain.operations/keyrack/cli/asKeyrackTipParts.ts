/**
 * .what = split a tip into its words and the url it ends with, if any
 * .why = a url is as long as it is; on the tip line it pushes the words past the edge of a
 *        terminal, so the url goes on a line of its own, below the words
 */
export const asKeyrackTipParts = (input: {
  tip: string;
}): { words: string; url: string | null } => {
  const match = input.tip.match(/^(.*?):? (https?:\/\/\S+)$/);
  if (!match) return { words: input.tip, url: null };
  return { words: match[1]!, url: match[2]! };
};
