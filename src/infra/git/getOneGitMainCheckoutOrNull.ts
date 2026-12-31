import { join } from 'node:path';
import { getOneGitDirOrNull } from './getOneGitDirOrNull';

/**
 * .what = the main checkout of a git repo root — itself for a standard repo, the main
 *   checkout for a worktree — or null when the root holds no `.git` it can read as either
 * .why = claude keys workspace trust by the MAIN checkout, not by a worktree's own path.
 *   measured 2026-09-27: a clone in a worktree whose `.claude.json` trusted only the
 *   worktree path dropped its allow rules as untrusted, and named the main checkout as
 *   the key it wanted; with that key added, the notice was gone
 *
 * .note = a worktree's `.git` is a FILE that holds `gitdir: <main>/.git/worktrees/<name>`,
 *   so the main checkout is read from that line, with no child process
 * .note = a `.git` file of another shape (a submodule's `gitdir: …/.git/modules/…`) yields
 *   null — no main checkout to name
 */
export const getOneGitMainCheckoutOrNull = (input: {
  repoRoot: string;
}): string | null => {
  const gitdir = getOneGitDirOrNull(input);
  if (gitdir === null) return null;

  // a standard repo is its own main checkout; a worktree's gitdir names it
  if (gitdir === join(input.repoRoot, '.git')) return input.repoRoot;
  return asMainCheckoutFromGitdirOrNull({ gitdir });
};

/**
 * .what = the main checkout a worktree's gitdir sits under, or null for any other shape
 * .note = a worktree's gitdir is `<main>/.git/worktrees/<name>`
 */
const asMainCheckoutFromGitdirOrNull = (input: {
  gitdir: string;
}): string | null =>
  input.gitdir.match(/^(?<main>.+)\/\.git\/worktrees\/[^/]+$/)?.groups?.main ??
  null;
