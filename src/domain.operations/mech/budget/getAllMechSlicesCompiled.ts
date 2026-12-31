import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';

import { asMechCachePath } from './asMechCachePath';
import {
  asMechSlicesOfBudgetsText,
  type MechBoxCompiled,
  type MechSumCompiled,
} from './asMechSlicesOfBudgetsText';

/**
 * .what = each slice of one worktree, as its flat file has it now; none where it has no such file
 *
 * .note = that worktree may be another than the one asked from: its file is read as it stands
 */
export const getAllMechSlicesCompiled = (input: {
  gitroot: string;
}): { boxes: MechBoxCompiled[]; sums: MechSumCompiled[] } => {
  const { gitroot } = input;
  const path = asMechCachePath({ gitroot, of: 'budgets' });
  return asMechSlicesOfBudgetsText({
    text: getFileContentOrNull({ path }) ?? '',
  });
};
