/**
 * .what = one line of a tab-separated file → its fields
 * .why = the way back from `asTsvLine`: a tab, a line break, and a backslash inside one are each two letters
 */
export const asFieldsOfTsvLine = (input: { line: string }): string[] =>
  Array.from(input.line.split('\t'), (field) =>
    field.replace(
      /\\([\\trn])/g,
      (_, letter: string) => LETTERS[letter] ?? letter,
    ),
  );

const LETTERS: Record<string, string> = { t: '\t', r: '\r', n: '\n' };
