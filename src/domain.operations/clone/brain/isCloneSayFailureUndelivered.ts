/**
 * .what = did a failed say prove that its bytes never reached the clone's pty
 * .why = only a proven non-delivery is safe to roll the pin back for. a `withheld` failure
 *   carries `delivered: false` (throwCloneSayFailure spreads the say record into the error
 *   metadata), so the swap surely did not land. every other failure may have landed: a
 *   `buffered`, `absent` or `unreadable` one says `delivered: true`, and a reach fault (a
 *   wedge, an exit mid-dispatch) carries no delivery fact at all, though the say pipe
 *   measured such messages land
 *
 * .note = so an unknown reads false, and the caller keeps the new pin: a seat left pinned to
 *   a choice it may not run is still protected, while a seat left unpinned after a landed
 *   swap is open to the next one
 */
export const isCloneSayFailureUndelivered = (input: {
  error: unknown;
}): boolean => {
  if (typeof input.error !== 'object' || input.error === null) return false;
  const metadata: unknown = Reflect.get(input.error, 'metadata');
  if (typeof metadata !== 'object' || metadata === null) return false;
  return Reflect.get(metadata, 'delivered') === false;
};
