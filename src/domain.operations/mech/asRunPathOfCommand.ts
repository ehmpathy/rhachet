/**
 * .what = the file a hook command runs: its first word with a `/`, with a lead `./` cut
 * .why = a mech line and a role hook name one file in two places; the path is what joins them
 *
 * .note = null where no word has a `/` (an `rhx <skill>` command names no file)
 */
export const asRunPathOfCommand = (input: {
  command: string | null;
}): string | null => {
  if (!input.command) return null;
  const word = input.command
    .split(/\s+/)
    .find((one) => one.includes('/'));
  if (!word) return null;
  return word.startsWith('./') ? word.slice(2) : word;
};
