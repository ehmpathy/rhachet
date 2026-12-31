/**
 * .what = detect the line the cli prints once the login completes
 * .why = a poller this process did not spawn has no exit code to read; its log is the verdict
 */
export const isAwsSsoLoginSuccess = (input: { output: string }): boolean =>
  /Successfully logged into/i.test(input.output);
