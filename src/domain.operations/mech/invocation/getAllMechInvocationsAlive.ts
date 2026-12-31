import { getAllDirEntriesOrNone } from '@src/infra/filesystem/getAllDirEntriesOrNone';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { isFileLocked } from '@src/infra/lock/isFileLocked';

import { join } from 'node:path';
import {
  asMechInvocationOfFile,
  type MechInvocationOfFile,
} from './asMechInvocationOfFile';

/**
 * .what = each invocation of a worktree that isn't over: its gate has the lock of its file, and aught of it is left
 * .why = an invocation outlives the wake that started it, its unit, and its trigg. so whoever would start a
 *   second one asks here, and never systemd (F278, F292)
 *
 * .note = one that was refused never began, so it is in no one's way
 * .note = one that is on its way out has no place any more, and isn't over: it may write its last yet
 */
export const getAllMechInvocationsAlive = (context: {
  runtime: string | null;
}): MechInvocationOfFile[] => {
  if (context.runtime === null) return [];
  const dir = join(context.runtime, 'invocations');
  return getAllDirEntriesOrNone({ dir }).flatMap((name) => {
    const path = join(dir, name);
    const text = getFileContentOrNull({ path });
    const read = text === null ? null : asMechInvocationOfFile({ text });
    if (!read || read.stage === 'over' || read.verdict?.how === 'refused')
      return [];
    return isFileLocked({ path }) ? [read] : [];
  });
};
