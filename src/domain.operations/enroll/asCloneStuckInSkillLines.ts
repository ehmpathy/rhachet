/**
 * .what = a clone that could not leave the skill that enrolled it → the lines that tell when it will end
 * .why = it boots all the same, and its caller has to hear that it ends when that skill does
 *
 * .note = it ends on a blank line, as its peer receipts do
 */
export const asCloneStuckInSkillLines = (input: {
  cause: unknown;
}): string[] => [
  '👉 this clone is still part of the skill that enrolled it, so it ends when that skill does',
  `   └─ reason = ${input.cause instanceof Error ? input.cause.message : String(input.cause)}`,
  '',
];
