/**
 * .what = the message of a thrown value, or its string form when it carries none
 * .why = read by shape, never `instanceof`: an fs error can cross a realm (jest) and fail the check
 */
export const asErrorMessage = (error: unknown): string =>
  typeof error === 'object' &&
  error !== null &&
  'message' in error &&
  typeof error.message === 'string'
    ? error.message
    : String(error);
