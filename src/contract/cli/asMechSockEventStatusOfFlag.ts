import { ConstraintError } from 'helpful-errors';

/**
 * .what = `--status failed`; null where it was left out
 * .why = a status that no act is for is refused by name, never read as a pick of none
 *
 * .note = it takes no other: a `kept` event is owed already, and one that `served` is done
 */
export const asMechSockEventStatusOfFlag = (input: {
  raw: string | undefined;
}): 'failed' | null => {
  const { raw } = input;
  if (raw === undefined) return null;
  if (raw === 'failed') return raw;
  throw new ConstraintError(`--status takes failed alone, and not "${raw}"`, {
    status: raw,
    hint: 'use --status failed, or --exid <exid> for one event',
  });
};
