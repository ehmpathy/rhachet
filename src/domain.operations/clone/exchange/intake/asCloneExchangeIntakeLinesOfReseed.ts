/**
 * .what = the stderr lines that name each transcript a capture reseeded
 * .why = a transcript that shrank below its offset lost turns the brain-cli rewrote away; the stop says
 *   which, and where the capture picked up
 */
export const asCloneExchangeIntakeLinesOfReseed = (input: {
  reseeded: { transcript: string; offset: number; size: number }[];
}): string[] =>
  input.reseeded.flatMap((reseed) => [
    '🪝 hooks.dispatch · Stop · intake capture reseeded',
    `   ├─ transcript = ${reseed.transcript}`,
    `   ├─ offset = ${reseed.offset}, size = ${reseed.size}`,
    '   └─ reseeded at its last human turn',
  ]);
