import type { HasRepo } from '@src/domain.objects/HasRepo';
import type { Role } from '@src/domain.objects/Role';
import type { RoleHooksOnBrain } from '@src/domain.objects/RoleHooksOnBrain';

import { join } from 'node:path';

/**
 * .what = the rhachet args of the onStop hook that holds a stop once a `.this` boot exceeds
 *         its cap, or a mod's `of:` pin no longer names the installed role
 * .why = it names its caller (`rule.require.when-names-the-caller`), so the command can tell a
 *        hook run from a hand run
 */
export const REPO_THIS_BUDGET_HOOK_ARGS = 'roles cost --all --when hook.onStop';

/**
 * .what = the full command the budget hook runs
 * .why = the local bin, as every other hook in a brain dir runs, since a hook fires on every stop
 */
export const REPO_THIS_BUDGET_HOOK_COMMAND = `./node_modules/.bin/rhachet ${REPO_THIS_BUDGET_HOOK_ARGS}`;

/**
 * .what = the slug of the `.this` role that carries the sweep where no budget arms it
 * .why = a mod or a clone is no `.this` role, so the carrier takes the repo-wide role's slug, the
 *        one `rhx init` findserts a budget for
 */
export const REPO_THIS_CARRIER_SLUG_FOR_MODS = 'any';

/**
 * .what = the one framework-owned hook rhachet supports: the repo-wide onStop sweep
 * .why = three facts drift with no upkeep, and a drift no stop names is a drift no clone learns
 *        of: a `.this` boot past its `budget.tokens`, a mod whose `of:` pin no longer names the
 *        installed role, and a live clone whose boot moved on since it spawned. a budget in a
 *        `.this` role's `boot.yml`, a mod dir under `.agent/repo=.mods`, or a clone dir arms
 *        it; rhachet adds the sweep, so no human has to wire it
 *        (`rule.forbid.framework-owned-hooks` names these as its three exceptions)
 */
const REPO_THIS_BUDGET_HOOKS: RoleHooksOnBrain = {
  onStop: [{ command: REPO_THIS_BUDGET_HOOK_COMMAND, timeout: 'PT60S' }],
};

/**
 * .what = a `.this` role, as the hook sync sees it — its slug and the sweep hook
 * .why = a repo-local role has no package and no registry, so it is built from its dir.
 *        the sync reads only `repo`, `slug`, and `hooks`; the rest are empty by truth
 */
export const asRepoThisSweepCarrierRole = (input: {
  gitroot: string;
  roleSlug: string;
}): HasRepo<Role> => {
  const roleDir = join(
    input.gitroot,
    '.agent',
    'repo=.this',
    `role=${input.roleSlug}`,
  );
  return {
    slug: input.roleSlug,
    name: input.roleSlug,
    purpose: `the repo's own ${input.roleSlug} role`,
    readme: { uri: join(roleDir, 'readme.md') },
    traits: [],
    skills: { dirs: [], refs: [] },
    briefs: { dirs: [] },
    hooks: { onBrain: REPO_THIS_BUDGET_HOOKS },
    repo: '.this',
  };
};
