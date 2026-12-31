/**
 * .what = decide whether a live reader's wait has passed its bound
 * .why = a human at a terminal gets a bounded window to approve (F4); a caller with no live
 *        reader never waits, so it has no bound to pass
 */
export const isAwsSsoLoginBoundPassed = (input: {
  isLiveReader: boolean;
  watchedSinceMs: number;
  nowMs: number;
  timeoutMs: number;
}): boolean =>
  input.isLiveReader && input.nowMs - input.watchedSinceMs >= input.timeoutMs;
