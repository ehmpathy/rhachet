/**
 * .what = the `set` command that mints one account's token anew, as a hint
 * .why = every refusal whose cure is a fresh mint names the same command, so the copies never drift
 */
export const asBrainAuthSetHint = (input: { email: string }): string =>
  `rhx brains auth set --account ${input.email}`;
