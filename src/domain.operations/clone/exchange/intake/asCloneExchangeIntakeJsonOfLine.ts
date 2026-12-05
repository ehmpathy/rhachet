/**
 * .what = the json value of one intake line, or null when the line is a torn append
 * .why = a killed writer can leave half a line; only that json syntax fault reads as "no value",
 *   so any other fault surfaces
 */
export const asCloneExchangeIntakeJsonOfLine = (input: {
  line: string;
}): unknown => {
  try {
    return JSON.parse(input.line);
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
};
