import { withAbsentAsNull } from '@src/infra/withAbsentAsNull';

import { readFileSync, statSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';

/**
 * .what = the git dir of one worktree's own: `<root>/.git`, or what its `.git` file names; null for none
 * .why = git keeps what one worktree is at, a rebase say, in that worktree's own dir and in no other
 *
 * .note = with no git process, since an init and each wake ask
 * .note = a worktree may name its dir by a path that begins at itself, as git 2.48 can write it
 * .note = a `.git` that vanishes between the stat and the read yields null, as if absent
 */
export const getOneGitDirOrNull = (input: {
  repoRoot: string;
}): string | null => {
  const marker = join(input.repoRoot, '.git');
  const stat = withAbsentAsNull({ read: () => statSync(marker) });
  if (!stat) return null;
  if (stat.isDirectory()) return marker;

  // a worktree's `.git` is a file, whose one line leads to its dir
  const content = withAbsentAsNull({
    read: () => readFileSync(marker, 'utf8'),
  });
  const named = content?.match(/^gitdir:\s*(?<path>.+)$/m)?.groups?.path;
  const gitdir = named?.trim();
  if (!gitdir) return null;
  return isAbsolute(gitdir) ? gitdir : join(input.repoRoot, gitdir);
};
