/** how many lines from the end of a failed consumer's stderr the stop shows */
const STDERR_LINES_SHOWN = 5;

/**
 * .what = the last non-empty lines of a consumer's stderr
 * .why = the stop shows the consumer's own diagnosis, so its class and cause reach the human
 */
export const asCloneExchangeIntakeStderrLinesShown = (input: {
  stderr: string;
}): string[] =>
  input.stderr
    .split('\n')
    .filter((line) => line.trim())
    .slice(-STDERR_LINES_SHOWN);
