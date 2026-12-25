import { ConstraintError } from 'helpful-errors';

import { asCloneAddressCanonical } from '@src/domain.operations/clone/asCloneAddressCanonical';

/**
 * .what = the clone address a `clone brain` verb acts on: `--clone`, else the caller's own clone
 * .why = a seat owner pins its own seat from inside it with no address to type; from a
 *   plain shell there is no self, so the verb must say to name one
 */
export const asCloneBrainTargetAddress = (input: {
  cloneFlag: string | null;
  callerSerial: string | null;
  usage: string;
}): string => {
  // an explicit address wins
  if (input.cloneFlag !== null) return input.cloneFlag;

  // inside a clone, the caller is the default target
  if (input.callerSerial !== null)
    return asCloneAddressCanonical({ slug: null, serial: input.callerSerial });

  // a plain shell has no self, so the caller must name the clone
  throw new ConstraintError(
    'no clone named, and this shell is not inside one',
    { hint: `name the clone: ${input.usage}` },
  );
};
