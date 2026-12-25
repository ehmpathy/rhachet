import { asCloneAddressCanonical } from '../asCloneAddressCanonical';
import { getOneCloneByRef } from '../getOneCloneByRef';

/**
 * .what = who sets a pin: the caller's clone address, or `human` from a plain shell
 * .why = a pin records its author, so a reader of `get` or a refusal knows whose seat it is
 *
 * .note = the stored `by` is a machine record, so it carries the canonical address; a
 *   caller serial with no clone dir still records its full serial
 */
export const getOneCloneBrainPinAuthor = (input: {
  repoPath: string;
  callerSerial: string | null;
}): string => {
  // a plain shell has no caller clone
  if (input.callerSerial === null) return 'human';

  // name the caller by its slug when it has one
  const caller = getOneCloneByRef({
    repoPath: input.repoPath,
    ref: { by: 'serial', serial: input.callerSerial },
  });
  return asCloneAddressCanonical(
    caller ?? { slug: null, serial: input.callerSerial },
  );
};
