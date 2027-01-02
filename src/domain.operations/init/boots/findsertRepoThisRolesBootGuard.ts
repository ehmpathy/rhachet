import { ConstraintError } from 'helpful-errors';

import { getAllDirEntriesOrNone } from '@src/infra/filesystem/getAllDirEntriesOrNone';

import { join } from 'node:path';
import { findsertBudgetIntoBootYml } from './findsertBudgetIntoBootYml';

/**
 * .what = findserts the budget each boot of a repo's own roles owes, and returns the ones created
 * .why = `.agent/repo=.this` dirs grow without upkeep. a budget in `boot.yml` is the opt-in
 *        that both boots the role and arms rhachet's built-in onStop gate
 *        (`getAllRepoThisRolesWithHooks`); it is created where absent and never changed
 *        where present
 *
 * .note = a boot.yml that can't be read skips its own role alone: the render and the stop name
 *   it, and an init never fails over it (`rule.forbid.blocks-on-enrollment`)
 */
export const findsertRepoThisRolesBootGuard = async (input: {
  repoPath: string;
}): Promise<{ role: string; tokens: number }[]> => {
  const dirOfRoles = join(input.repoPath, '.agent', 'repo=.this');
  const dirsOfRole = getAllDirEntriesOrNone({ dir: dirOfRoles }).filter((dir) =>
    dir.startsWith('role='),
  );

  // .note = deliberate mutation: one role at a time, since the token counter is one per process
  const created: { role: string; tokens: number }[] = [];
  for (const dirOfRole of dirsOfRole) {
    try {
      const found = await findsertBudgetIntoBootYml({
        pathToBoot: join(dirOfRoles, dirOfRole, 'boot.yml'),
        repoPath: input.repoPath,
      });
      if (found.budget === 'created')
        created.push({
          role: dirOfRole.slice('role='.length),
          tokens: found.tokens,
        });
    } catch (error: unknown) {
      if (!(error instanceof ConstraintError)) throw error;
    }
  }
  return created;
};
