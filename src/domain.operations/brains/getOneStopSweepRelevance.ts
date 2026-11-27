import { ConstraintError } from 'helpful-errors';

import { getOneDeclaredBudgetForSpec } from '@src/domain.operations/boot/getOneDeclaredBudgetForSpec';
import { isRepoSweepArmedByMods } from '@src/domain.operations/mods/isRepoSweepArmedByMods';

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
 * .note = `isCloned` is whether any actor has a clone dir; the drift check itself narrows
 *         further at the stop, to the one clone the stop belongs to
 * .note = `isModded` counts a mod, a stray entry, or an unreadable mods path: the sweep names
 *         every mod fault, and a fault no role carries has no other surface that repeats it
 */
export const getOneStopSweepRelevance = (input: {
  gitroot: string;
}): { isBudgeted: boolean; isModded: boolean; isCloned: boolean } => ({
  isBudgeted: isRepoThisBudgeted({ gitroot: input.gitroot }),
  isModded: isRepoSweepArmedByMods({ gitroot: input.gitroot }),
  isCloned: isRepoWithAnyClone({ gitroot: input.gitroot }),
});

/**
 * .what = whether any actor of this repo has a clone dir (`clones/serial=*`)
 * .why = the drift check is relevant only where a clone exists. the actors dir alone is no
 *        sign: `rhx init` makes it for the repo actor in every repo, clone or none
 * .note = it stops at the first clone it finds; it never lists every clone
 * .note = an absent actors or clones dir has no clone; every other errno throws (failhide)
 */
const isRepoWithAnyClone = (input: { gitroot: string }): boolean => {
  const actorsDir = join(input.gitroot, '.agent', '.actors');
  return getAllDirNamesOrNone({ dir: actorsDir }).some((actorDirName) =>
    getAllDirNamesOrNone({
      dir: join(actorsDir, actorDirName, 'clones'),
    }).some((name) => name.startsWith('serial=')),
  );
};

/**
 * .what = the entry names of a dir, or none when the dir is absent or is no dir
 */
const getAllDirNamesOrNone = (input: { dir: string }): string[] => {
  try {
    return readdirSync(input.dir);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException)?.code;
    if (code === 'ENOENT' || code === 'ENOTDIR') return [];
    throw error;
  }
};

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
