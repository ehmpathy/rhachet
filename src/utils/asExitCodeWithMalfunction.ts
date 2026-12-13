/**
 * .what = an exit code, with one more malfunction counted
 * .why = a step that otherwise succeeded exits 1 once a malfunction is found beside it (a drift
 *        not written, a package that failed to load); a step that already failed keeps its own
 *        code, so the graver signal is never masked
 */
export const asExitCodeWithMalfunction = (input: {
  exitCode: 0 | 1 | 2;
  isMalfunctioned: boolean;
}): 0 | 1 | 2 => {
  // a failure already named keeps its code
  if (input.exitCode !== 0) return input.exitCode;

  // a malfunction alone exits 1
  return input.isMalfunctioned ? 1 : 0;
};
