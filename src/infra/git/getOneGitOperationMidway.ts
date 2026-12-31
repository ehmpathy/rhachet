import { getFileStatOrNull } from '@src/infra/filesystem/getFileStatOrNull';

import { join } from 'node:path';
import { getOneGitDirOrNull } from './getOneGitDirOrNull';

/**
 * .what = what git itself keeps in a worktree's git dir, for as long as each operation is midway
 */
const MARKS = [
  { mark: 'rebase-merge', operation: 'rebase' },
  { mark: 'rebase-apply', operation: 'rebase' },
  { mark: 'MERGE_HEAD', operation: 'merge' },
  { mark: 'CHERRY_PICK_HEAD', operation: 'cherry-pick' },
  { mark: 'REVERT_HEAD', operation: 'revert' },
  { mark: 'BISECT_LOG', operation: 'bisect' },
] as const;

export type GitOperationMidway = (typeof MARKS)[number]['operation'];

/**
 * .what = which git operation this worktree is midway through, or null for none
 * .why = a rebase stands on a commit that no one chose. what that commit lacks is no word that it is to
 *   go, so an init there takes less away (F269)
 *
 * .note = a rebase picks each commit, and so may have a mark of that too: it is asked for first
 */
export const getOneGitOperationMidway = (input: {
  repoRoot: string;
}): GitOperationMidway | null => {
  const gitdir = getOneGitDirOrNull(input);
  if (!gitdir) return null;
  return (
    MARKS.find(({ mark }) => getFileStatOrNull({ path: join(gitdir, mark) }))
      ?.operation ?? null
  );
};
