import { createHash, randomBytes } from 'node:crypto';

/**
 * .what = a fresh pkce verifier, its s256 challenge, and a state, each base64url
 * .why = the three values that bind one browser approval to the one mint that asked for it
 * .note = each call draws new random bytes; the verifier never leaves this process but in the
 *   exchange body
 */
export const genClaudePkcePair = (): {
  verifier: string;
  challenge: string;
  state: string;
} => {
  const verifier = asBase64Url(randomBytes(32));
  return {
    verifier,
    challenge: asBase64Url(createHash('sha256').update(verifier).digest()),
    state: asBase64Url(randomBytes(32)),
  };
};

/**
 * .what = base64url, unpadded, as pkce requires
 * .why = node's `base64url` form is exactly that; named so the pkce steps read plainly
 */
const asBase64Url = (bytes: Buffer): string => bytes.toString('base64url');
