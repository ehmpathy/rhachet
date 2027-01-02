/**
 * .what = how many of `lines` the text `content` lacks
 * .why = a report says how many lines a findsert added; a null content has none of them
 */
export const asCountOfLinesAbsent = (input: {
  lines: string[];
  content: string | null;
}): number => {
  const linesPresent = new Set((input.content ?? '').split('\n'));
  return input.lines.filter((line) => !linesPresent.has(line)).length;
};
