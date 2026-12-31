import { asSystemdText } from './asSystemdText';

/**
 * .what = a text as one word of a unit's `ExecStart=` or `Environment=`, whatever is in it
 * .why = systemd splits at a space, reads a `%` and a `$` as its own, and a backslash as an escape. a path of a
 *   person's may have each of them
 */
export const asSystemdWord = (input: { text: string }): string =>
  `"${asSystemdText(input).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
