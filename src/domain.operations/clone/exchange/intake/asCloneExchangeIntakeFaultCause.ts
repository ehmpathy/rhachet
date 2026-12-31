/**
 * .what = the message a thrown fault carries, or null for a thrown value that is no fault
 * .why = a structural check, since an fs error thrown across a vm realm (e.g. under jest) fails
 *   `instanceof Error`; the stop turns a consumer's fault into that consumer's outcome, and rethrows
 *   a value it cannot read as one
 */
export const asCloneExchangeIntakeFaultCause = (input: {
  error: unknown;
}): string | null => {
  if (typeof input.error !== 'object' || input.error === null) return null;
  if (!('message' in input.error)) return null;
  return typeof input.error.message === 'string' ? input.error.message : null;
};
