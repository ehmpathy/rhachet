import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';

import { statSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';

/**
 * .what = the first line of a file, or null where no file is there
 * .note = one read, no exist probe: a file that goes between a probe and a read is an absence
 */
const asFirstLineOfFile = (input: { path: string }): string | null => {
  const text = getFileContentOrNull({ path: input.path });
  return text === null ? null : (text.split('\n')[0] ?? null);
};

/**
 * .what = the quarantine root of a repo: where each marker (`tools/<key>.json`) and each strike
 *   file (`strikes/<key>.tsv`) sits
 * .why = one root for every worktree of a repo, so one bench binds the whole repo; the dispatcher
 *   resolves the same root (`bin/hooks.dispatch.sh`), and the two must agree or a marker binds one
 *   reader and not the other
 *
 * .note = order: the override (RHACHET_QUARANTINE_DIR), else `<git common dir>/rhachet/quarantine`,
 *   else `<repo>/.agent/.quarantine` where no git is found
 * .note = a worktree's `.git` is a file that names its gitdir; that gitdir's `commondir` names the
 *   main checkout's `.git`
 */
export const getOneMechQuarantineDirOfRepo = (input: {
  repoPath: string;
  quarantineDirOverride: string | null;
}): string => {
  // the override wins
  if (input.quarantineDirOverride) return input.quarantineDirOverride;

  // a main checkout: its `.git` is a dir; one stat, no exist probe, so an unreadable `.git`
  //   throws, never reads as absent
  const dotGit = join(input.repoPath, '.git');
  if (statSync(dotGit, { throwIfNoEntry: false })?.isDirectory())
    return join(dotGit, 'rhachet', 'quarantine');

  // no git: the repo's own dir
  const gitdirLine = asFirstLineOfFile({ path: dotGit });
  if (gitdirLine === null) return join(input.repoPath, '.agent', '.quarantine');

  // a worktree: its gitdir, then that gitdir's common dir
  const gitdirNamed = gitdirLine.replace(/^gitdir: /, '');
  const gitdir = isAbsolute(gitdirNamed)
    ? gitdirNamed
    : join(input.repoPath, gitdirNamed);
  const commondirNamed = asFirstLineOfFile({ path: join(gitdir, 'commondir') });
  if (commondirNamed === null) return join(gitdir, 'rhachet', 'quarantine');
  const commondir = isAbsolute(commondirNamed)
    ? commondirNamed
    : join(gitdir, commondirNamed);
  return join(commondir, 'rhachet', 'quarantine');
};
