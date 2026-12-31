/**
 * .what = run a body with `console.log` routed to stderr, when asked, then restore it
 * .why = a verb whose stdout is a payload (`keyrack get --output value|json`) may trigger an
 *        unlock, and an unlock renders its progress tree for the human via `console.log`; a
 *        parser of that stdout must read the payload alone, so the tree goes to stderr where
 *        a human still sees it
 *
 * .note = the choice is made once, at the cli seam, so every render below it keeps one path
 * .note = the redirect is process-global for the span of the body. it holds because one cli call
 *         runs per process and no other logger runs beside the body; a nest is safe, since each
 *         `finally` restores the `console.log` it found
 */
export const withConsoleLogOnStderr = async <T>(input: {
  isStdoutPayload: boolean;
  body: () => Promise<T>;
}): Promise<T> => {
  // a human report: stdout is the report, so naught moves
  if (!input.isStdoutPayload) return input.body();

  // a payload: the human tree moves to stderr for the span of the body, and only for it
  const logBefore = console.log;
  console.log = (...args: unknown[]) => console.error(...args);
  try {
    return await input.body();
  } finally {
    console.log = logBefore;
  }
};
