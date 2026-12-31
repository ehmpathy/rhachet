/**
 * .what = the `gitdir:` path that a worktree's `.git` file names, or null where it names none
 * .why = the one line that leads from a worktree to its own git dir, with no git process
 */
export const asGitdirOfMarkerOrNull = (input: {
  content: string;
}): string | null =>
  input.content.match(/^gitdir:\s*(?<path>.+)$/m)?.groups?.path?.trim() || null;
