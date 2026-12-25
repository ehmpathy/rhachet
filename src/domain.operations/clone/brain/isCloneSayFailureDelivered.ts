/**
 * .what = did a failed say prove that its bytes reached the clone's pty
 * .why = a say can fail after the swap landed (`buffered`, `absent`, `unreadable`), and its
 *   failure record carries `delivered: true` (throwCloneSayFailure spreads the say record
 *   into the error metadata). such a swap may have been taken, so a restore of the prior pin
 *   would leave a pin that names a brain the seat no longer runs
 *
 * .note = only an explicit `delivered: true` counts. a failure with no delivery fact (a
 *   wedge, a socket fault, a pre-dispatch refusal) reads false, so the caller keeps its
 *   prior restore rule there
 */
export const isCloneSayFailureDelivered = (input: {
  error: unknown;
}): boolean => {
  if (typeof input.error !== 'object' || input.error === null) return false;
  const metadata: unknown = Reflect.get(input.error, 'metadata');
  if (typeof metadata !== 'object' || metadata === null) return false;
  return Reflect.get(metadata, 'delivered') === true;
};
