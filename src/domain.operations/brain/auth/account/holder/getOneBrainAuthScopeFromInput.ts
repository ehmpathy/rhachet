import { ConstraintError } from 'helpful-errors';

import { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';
import { getOneGitMainCheckoutOrNull } from '@src/infra/git/getOneGitMainCheckoutOrNull';
import { getOneGitRepoRootSync } from '@src/infra/git/getOneGitRepoRootSync';
import { getOneRepoPath } from '@src/infra/host/getOneRepoPath';

/**
 * .what = the scopes `--scope` takes, named in each refusal
 * .why = the no-scope and unknown-scope refusals list the same choices, so they never disagree
 */
export const BRAIN_AUTH_SCOPE_CHOICES =
  'grove (every clone on this box) · repo (every checkout of this repo) · tree (this checkout) · @:<slug> (one clone)';

/**
 * .what = the scope a `--scope` value names, keyed from the caller's cwd
 * .why = `use` and `get` read one scope shape; the repo and tree keys come from the checkout the
 *   caller stands in
 * .note = repo is keyed by the main checkout, which maps one to one to the git common dir: every
 *   worktree of a repo shares it, a later one too (F29)
 * .note = repo and tree outside a git checkout refuse, rather than key a scope by a stray dir
 */
export const getOneBrainAuthScopeFromInput = (input: {
  scope: string;
  cwd: string;
}): BrainAuthScope => {
  // the box
  if (input.scope === 'grove')
    return new BrainAuthScope({ kind: 'grove', ref: null });

  // one clone, by its address
  if (input.scope.startsWith('@:')) {
    const ref = input.scope.slice(2);
    if (!ref)
      throw new ConstraintError('a clone scope names no clone', {
        scope: input.scope,
        hint: 'name the clone: --scope @:<slug>   # the clones here: rhx clone list',
      });
    return new BrainAuthScope({ kind: 'clone', ref });
  }

  // a bare `clone` is the old form; the clone sigil carries the choice (F28)
  if (input.scope === 'clone')
    throw new ConstraintError('a clone scope names its clone', {
      scope: input.scope,
      scopes: BRAIN_AUTH_SCOPE_CHOICES,
      hint: 'name the clone: --scope @:<slug>',
    });

  // repo and tree are keyed by the checkout the caller stands in
  if (input.scope === 'repo' || input.scope === 'tree') {
    const root = getOneGitRepoRootSync({ from: input.cwd });
    if (!root)
      throw new ConstraintError(`--scope ${input.scope} needs a git checkout`, {
        cwd: input.cwd,
        hint: `run from inside the checkout, or use --scope grove`,
      });
    const ref =
      input.scope === 'tree'
        ? getOneRepoPath({ from: root })
        : getOneRepoPath({
            from: getOneGitMainCheckoutOrNull({ repoRoot: root }) ?? root,
          });
    return new BrainAuthScope({ kind: input.scope, ref });
  }

  // any other value
  throw new ConstraintError('unknown scope', {
    scope: input.scope,
    scopes: BRAIN_AUTH_SCOPE_CHOICES,
    hint: 'rhx brains auth use --account <email> --scope grove   # or repo, tree, @:<slug>',
  });
};
