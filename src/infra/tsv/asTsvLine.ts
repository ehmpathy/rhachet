/**
 * .what = fields → one line of a tab-separated file
 * .why = a reason or a fault is a person's own words, and may have a tab or a line break in it. each is
 *   written as two letters, `\t` and `\n`, so one fact is one line, whoever reads it
 */
export const asTsvLine = (input: { fields: string[] }): string =>
  Array.from(input.fields, (field) =>
    field
      .replace(/\\/g, '\\\\')
      .replace(/\t/g, '\\t')
      .replace(/\r/g, '\\r')
      .replace(/\n/g, '\\n'),
  ).join('\t');
