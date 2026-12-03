/**
 * .what = the `--owner` flag a keyrack hint carries, or none for the human's own keyrack
 * .why = a null owner is the caller's default keyrack; `rhx keyrack init --owner default` would
 *   name a second keyrack, literally called `default`, so the flag is left off
 */
export const asBrainAuthKeyrackOwnerFlag = (input: {
  owner: string | null;
}): string => (input.owner ? ` --owner ${input.owner}` : '');
