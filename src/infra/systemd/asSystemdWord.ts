import { asSystemdText } from './asSystemdText';

/**
 * .what = a text as one word of a unit's `ExecStart=` or `Environment=`, whatever is in it
 * .why = systemd splits at a space, reads a `%` as its own, and a backslash as an escape. a path of a person's
 *   may have each of them
 *
 * .note = a `$` is left as it is: systemd reads one in an `ExecStart=` alone, so whoever writes that doubles it
 */
export const asSystemdWord = (input: { text: string }): string =>
  `"${asSystemdText(input).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
