/**
 * .what = decide whether a caller with no live reader should detach now, and why
 * .why = a robot cannot approve and must not block (F9): it detaches once the prompt has been
 *        out a short grace, or once the cli has been silent so long that a prompt may never come
 *
 * .note = the grace lets a cli that ends at once (an instant approval, an instant fault) report
 *         its true result in this run, never a false `not yet approved`
 *
 * .returns
 *   - `'prompt'` when the prompt (or the raw words) reached the caller a grace ago
 *   - `'silence'` when the cli printed naught within the silence window
 *   - `null` when the caller has a live reader, or should keep watch
 */
export const asAwsSsoLoginDetachCause = (input: {
  isLiveReader: boolean;
  promptOutAtMs: number | null;
  firstOutputAtMs: number | null;
  watchedSinceMs: number;
  nowMs: number;
  graceMs: number;
  silenceMs: number;
}): 'prompt' | 'silence' | null => {
  if (input.isLiveReader) return null;
  if (input.promptOutAtMs !== null)
    return input.nowMs - input.promptOutAtMs >= input.graceMs ? 'prompt' : null;
  const isSilentTooLong =
    input.firstOutputAtMs === null &&
    input.nowMs - input.watchedSinceMs >= input.silenceMs;
  return isSilentTooLong ? 'silence' : null;
};
