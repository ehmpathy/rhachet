/**
 * .what = one line of an invocation's file, or of a settler's jobs → its fields
 * .why = the gate writes both, tabs between fields, with a tab, a line break, and a percent inside one
 *   encoded. so one hand here reads what `life_field` there wrote
 *
 * .note = any other `%` is left as it is: no letter that the gate wrote is ever lost to a guess
 */
export const asMechLineFields = (input: { line: string }): string[] =>
  Array.from(input.line.split('\t'), (field) =>
    field.replace(/%(09|0A|0D|25)/g, (_, code: string) =>
      String.fromCharCode(Number.parseInt(code, 16)),
    ),
  );
