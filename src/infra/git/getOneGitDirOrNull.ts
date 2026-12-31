import { withAbsentAsNull } from '@src/infra/withAbsentAsNull';

import { readFileSync, statSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { asGitdirOfMarkerOrNull } from './asGitdirOfMarkerOrNull';

/**
 * .what = the git dir of one worktree's own: `<root>/.git`, or what its `.git` file names; null for none
 * .why = git keeps what one worktree is at, a rebase say, in that worktree's own dir and in no other
 *
 * .note = with no git process, since an init and each wake ask
 * .note = a worktree may name its dir by a path that begins at itself, as git 2.48 can write it
 */
export const getOneGitDirOrNull = (input: {
  repoRoot: string;
}): string | null => {
  const marker = join(input.repoRoot, '.git');
  const stat = withAbsentAsNull({ read: () => statSync(marker) });
  if (!stat) return null;
  if (stat.isDirectory()) return marker;
  const content = withAbsentAsNull({
    read: () => readFileSync(marker, 'utf8'),
  });
  const gitdir = content && asGitdirOfMarkerOrNull({ content });
  if (!gitdir) return null;
  return isAbsolute(gitdir) ? gitdir : join(input.repoRoot, gitdir);
};
