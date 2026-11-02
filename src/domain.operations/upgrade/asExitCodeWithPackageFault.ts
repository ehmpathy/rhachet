/**
 * .what = the upgrade's exit code once a package load fault in the record converge is counted
 * .why = a fault is a malfunction (1); a boot sync that already asks for a human fix (2) or
 *        reports a malfunction keeps its own code, so the graver signal is never masked
 */
export const asExitCodeWithPackageFault = (input: {
  exitCode: 0 | 1 | 2;
  hasPackageErrors: boolean;
}): 0 | 1 | 2 => {
  if (!input.hasPackageErrors) return input.exitCode;
  if (input.exitCode === 0) return 1;
  return input.exitCode;
};
