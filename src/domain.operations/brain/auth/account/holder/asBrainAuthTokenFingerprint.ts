import { createHash } from 'node:crypto';

/**
 * .what = a short one-way fingerprint of a token
 * .why = names a token for a compare, never for a read: the token cannot be derived from it
 */
export const asBrainAuthTokenFingerprint = (input: { token: string }): string =>
  createHash('sha256').update(input.token).digest('hex').slice(0, 12);
