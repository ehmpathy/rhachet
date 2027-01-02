/**
 * .what = a text as the whole of a field that takes no quotes, as one that is a path alone
 * .why = systemd reads a `%` as its own there too
 */
export const asSystemdText = (input: { text: string }): string =>
  input.text.replace(/%/g, '%%');
