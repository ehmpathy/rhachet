import { asMechOfAddress } from './asMechOfAddress';

/**
 * .what = is it a hook whose address is a hash of its command, and so says naught of what it runs?
 */
export const isMechNamedByHash = (input: { address: string }): boolean => {
  const mech = asMechOfAddress(input);
  return mech !== null && 'call' in mech;
};
