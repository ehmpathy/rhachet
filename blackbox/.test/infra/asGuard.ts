/**
 * .what = the body of a guard skill that denies one word, and has its own reason
 * .why = the suites of the mech hooks share it, so a guard reads the same in each
 */
export const asGuard = (word: string): string =>
  `grep -q "${word}" && { echo "no ${word} today" >&2; exit 2; }\nexit 0`;
