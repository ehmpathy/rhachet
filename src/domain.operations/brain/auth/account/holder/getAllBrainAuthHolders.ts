import type { BrainAuthHolder } from '@src/domain.objects/BrainAuthHolder';
import { getAllDirEntriesOrNone } from '@src/infra/filesystem/getAllDirEntriesOrNone';

import { join } from 'node:path';
import { getOneBrainAuthHolderAtPath } from './getOneBrainAuthHolderAtPath';
import { getOneBrainAuthHoldersDir } from './getOneBrainAuthHoldersDir';

/**
 * .what = every holder of a brain on this box
 * .why = `get` names each account's scopes; `set` renews each copy of a renewed account; `del`
 *   refuses an account any holder still holds
 * .note = a temp file mid-write (`.tmp`) is skipped; each holder carries its own scope
 */
export const getAllBrainAuthHolders = (input: {
  home: string;
  brain: string;
}): BrainAuthHolder[] => {
  const dir = getOneBrainAuthHoldersDir(input);
  return getAllDirEntriesOrNone({ dir })
    .filter((name) => name.endsWith('.json'))
    .flatMap((name) => {
      const holder = getOneBrainAuthHolderAtPath({ path: join(dir, name) });
      return holder ? [holder] : [];
    });
};
