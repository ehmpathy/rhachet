/**
 * .what = fields → one line, as `asMechLineFields` and the gate's own reader take it apart again
 *
 * .note = a tab, a line break, and a percent inside a field are encoded, so no text ever ends its own line
 */
export const asMechLineText = (input: { fields: string[] }): string =>
  `${Array.from(input.fields, (field) =>
    field.replace(
      /[\t\n\r%]/g,
      (one) =>
        `%${one.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`,
    ),
  ).join('\t')}\n`;
