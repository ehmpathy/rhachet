import { ConstraintError } from 'helpful-errors';

import { asCloneRef } from '@src/domain.operations/clone/asCloneRef';
import { getOneCloneByRef } from '@src/domain.operations/clone/getOneCloneByRef';

/**
 * .what = a flag that names one clone → its full serial; null where it was left out
 * .why = `--clone` and `--for-clone` each name one, and are read alike
 *
 * .note = a whole serial is taken by its letters: a quarantine, or an event, may outlive the clone it is of
 */
export const asCloneSerialOfFlag = (
  input: { flag: `--${string}`; raw: string | undefined },
  context: { gitroot: string },
): string | null => {
  const { flag, raw } = input;
  if (raw === undefined) return null;
  const ref = asCloneRef({ raw });
  if (ref.by === 'serial') return ref.serial;
  const found = getOneCloneByRef({ repoPath: context.gitroot, ref });
  if (found) return found.serial;
  throw new ConstraintError(
    `no clone here is '${raw}'. \`rhx clone list\` shows each one`,
    { flag, value: raw, hint: `mend ${flag}, or leave it out` },
  );
};
