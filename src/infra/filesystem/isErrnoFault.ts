/**
 * .what = is this a node fs error, of any errno code
 * .why = a caller that may absorb an fs fault (and only an fs fault) needs one allowlist;
 *        a structural check, since an fs error thrown across a vm realm (e.g. under jest)
 *        fails `instanceof Error`
 */
export const isErrnoFault = (error: unknown): error is NodeJS.ErrnoException =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  typeof error.code === 'string' &&
  'message' in error &&
  typeof error.message === 'string';
