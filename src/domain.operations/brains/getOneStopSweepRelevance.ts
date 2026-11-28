import { ConstraintError } from 'helpful-errors';

import { getOneDeclaredBudgetForSpec } from '@src/domain.operations/boot/getOneDeclaredBudgetForSpec';
import { getAllRoleModEntries } from '@src/domain.operations/role/getAllRoleModEntries';

import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = which of the stop sweep's three checks are relevant to this repo
 * .why = a hook does only the work relevant to its caller (`rule.require.narrow-hooks-to-their-relevance`):
 *        the arm installs the sweep where any check is relevant, and the stop runs each check
 *        only where it is. one op answers both, so the arm and the stop never disagree
 *
 * .note = each answer is a few stats and small reads; none globs a tree
 * .note = a `.this` boot.yml that fails to parse reads as budgeted, so the budget verdict runs
 *         and names the fault, never skips it
 * .note = `isCloned` is whether the repo has an actors dir; the drift check itself narrows
 *         further at the stop, to the one clone the stop belongs to
 */
export const getOneStopSweepRelevance = (input: {
  gitroot: string;
}): { isBudgeted: boolean; isModded: boolean; isCloned: boolean } => ({
  isBudgeted: isRepoThisBudgeted({ gitroot: input.gitroot }),
  isModded: getAllRoleModEntries({ cwd: input.gitroot }).slugs.length > 0,
  isCloned:
    statSync(join(input.gitroot, '.agent', '.actors'), {
      throwIfNoEntry: false,
    })?.isDirectory() ?? false,
});

/**
 * .what = whether any `.agent/repo=.this` role's boot.yml declares a budget
 * .note = an absent `.this` dir declares none; every other errno throws (failhide)
 */
const isRepoThisBudgeted = (input: { gitroot: string }): boolean => {
  const repoThisDir = join(input.gitroot, '.agent', 'repo=.this');
  const roleDirNames = ((): string[] => {
    try {
      return readdirSync(repoThisDir);
    } catch (error) {
      if ((error as NodeJS.ErrnoException)?.code === 'ENOENT') return [];
      throw error;
    }
  })().filter((name) => name.startsWith('role='));
  return roleDirNames.some((roleDirName) => {
    const pathToBoot = join(repoThisDir, roleDirName, 'boot.yml');
    if (!statSync(pathToBoot, { throwIfNoEntry: false })) return false;
    try {
      return getOneDeclaredBudgetForSpec({ pathToSpec: pathToBoot }) !== null;
    } catch (error) {
      if (error instanceof ConstraintError) return true;
      throw error;
    }
  });
};
