import { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';
import { getOneGitMainCheckoutOrNull } from '@src/infra/git/getOneGitMainCheckoutOrNull';
import { getOneGitRepoRootSync } from '@src/infra/git/getOneGitRepoRootSync';
import { getOneRepoPath } from '@src/infra/host/getOneRepoPath';

/**
 * .what = the scopes a clone at this cwd reads, nearest first: its clone refs, then tree, repo, grove
 * .why = the one lookup order (vision, a scope is a holder): the spawn takes the first that holds an
 *   account, and `use` reports before and after through the same chain
 * .note = `cloneRefs` are the clone's slug and serial forms, any of which `use --scope @:<ref>` may
 *   have named; an empty list reads as a spawn with no clone identity
 * .note = outside a git checkout, tree and repo drop out and the chain is clone → grove
 */
export const getAllBrainAuthScopesNearestFirst = (input: {
  cwd: string;
  cloneRefs: string[];
}): BrainAuthScope[] => {
  const clones = input.cloneRefs.map(
    (ref) => new BrainAuthScope({ kind: 'clone', ref }),
  );
  const root = getOneGitRepoRootSync({ from: input.cwd });
  const checkout = root
    ? [
        new BrainAuthScope({
          kind: 'tree',
          ref: getOneRepoPath({ from: root }),
        }),
        new BrainAuthScope({
          kind: 'repo',
          ref: getOneRepoPath({
            from: getOneGitMainCheckoutOrNull({ repoRoot: root }) ?? root,
          }),
        }),
      ]
    : [];
  return [
    ...clones,
    ...checkout,
    new BrainAuthScope({ kind: 'grove', ref: null }),
  ];
};
