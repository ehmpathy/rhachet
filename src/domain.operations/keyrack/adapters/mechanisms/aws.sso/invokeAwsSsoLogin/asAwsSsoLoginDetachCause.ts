/**
 * .what = decide whether a caller with no live reader should detach now, and why
 * .why = a robot cannot approve and must not block (F9): it detaches once the prompt is out,
 *        or once the cli has been silent so long that a prompt may never come
 *
 * .returns
 *   - `'prompt'` when the prompt (or the raw words) reached the caller
 *   - `'silence'` when the cli printed naught within the silence window
 *   - `null` when the caller has a live reader, or should keep watch
 */
export const asAwsSsoLoginDetachCause = (input: {
  isLiveReader: boolean;
  isPromptOut: boolean;
  firstOutputAtMs: number | null;
  watchedSinceMs: number;
  nowMs: number;
  silenceMs: number;
}): 'prompt' | 'silence' | null => {
  if (input.isLiveReader) return null;
  if (input.isPromptOut) return 'prompt';
  const isSilentTooLong =
    input.firstOutputAtMs === null &&
    input.nowMs - input.watchedSinceMs >= input.silenceMs;
  return isSilentTooLong ? 'silence' : null;
};
