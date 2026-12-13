import { MalfunctionError } from 'helpful-errors';

import { spawnSync } from 'node:child_process';

/**
 * .what = the gitignore rule that ignores a path, as `<source>:<line>:<pattern>`; null when git
 *         does not ignore it, or the dir is no git repo
 * .why = a file a human must commit is lost in silence when a rule ignores it; the rule names
 *        the line to fix
 *
 * .note = `git check-ignore` answers by exit code: 0 = ignored, 1 = not ignored, 128 = no repo.
 *         `-q` answers the question; `-v` then names the rule, so a negation match is never read
 *         as an ignore
 * .note = any other outcome (git absent, a fatal) fails loud, never reads as "not ignored"
 */
export const getOneGitIgnoreRuleOrNull = (input: {
  repo: string;
  path: string;
}): string | null => {
  // ask whether git ignores the path
  const asked = spawnSync(
    'git',
    ['check-ignore', '--no-index', '-q', input.path],
    {
      cwd: input.repo,
      encoding: 'utf8',
    },
  );
  if (asked.status === 1 || asked.status === 128) return null;
  if (asked.status !== 0)
    throw new MalfunctionError('git check-ignore gave no answer', {
      repo: input.repo,
      path: input.path,
      status: asked.status,
      stderr: asked.stderr,
      cause: asked.error,
      hint: 'check that git is on PATH',
    });

  // name the rule that ignores it
  const named = spawnSync(
    'git',
    ['check-ignore', '--no-index', '-v', input.path],
    { cwd: input.repo, encoding: 'utf8' },
  );
  const [rule] = named.stdout.split('\t');
  return rule?.trim() || 'a gitignore rule';
};
