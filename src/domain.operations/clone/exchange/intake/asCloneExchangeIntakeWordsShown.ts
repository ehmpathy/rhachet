/**
 * .what = a human's words as one quoted line, cut to a short length
 * .why = the cli shows a record in one line; the full words stay in the intake file and in `--output json`
 */
export const asCloneExchangeIntakeWordsShown = (input: {
  text: string;
}): string => {
  const line = (input.text.split('\n')[0] ?? '').trim();
  // cut on code points, so an emoji at the edge is never split into a lone surrogate
  const chars = [...line];
  const isCut = chars.length > 60 || input.text.includes('\n');
  return `"${chars.slice(0, 60).join('')}${isCut ? '…' : ''}"`;
};
