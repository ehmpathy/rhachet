/**
 * .what = decide whether the poller a call watches has ended
 * .why = a poller this call spawned reports its end by its exit event; a peer's poller, which
 *        this call cannot hear exit, ends when its pid no longer answers
 */
export const isAwsSsoLoginWatchedEnded = (input: {
  isSpawnedHere: boolean;
  exitSeen: boolean;
  isPollerAlive: boolean;
}): boolean => (input.isSpawnedHere ? input.exitSeen : !input.isPollerAlive);
