import type { ContextCli } from '@src/domain.objects/ContextCli';
import { withRoleViewLock } from '@src/domain.operations/role/withRoleViewLock';

import { getAllRoleModEntries } from './getAllRoleModEntries';
import { getAllRoleModFaultsOfModsDir } from './getAllRoleModFaultsOfModsDir';
import { isRepoModded } from './isRepoModded';
import { syncRoleModdedViewsWithinLock } from './syncRoleModdedViewsWithinLock';

/**
 * .what = put every modded view on disk in step with `.agent/repo=.mods/`
 * .why = a mod changes the role dir itself (F8 b), so a render must materialize the view
 *        first; every render path calls this one sync (F13)
 *
 * .note = no mod dir and no view record → no write; an unmodded repo's layout is untouched
 * .note = a fresh view is left as it is; a render that changes naught rewrites no link
 * .note = each refusal is caught per role, so it never stops the walk: the role is returned to
 *   its published form where it can be, the refusal is kept in the role's view record, and the
 *   boot of each actor that carries the role skips the mod and names the fault
 * .note = an entry of the mods dir that names no role is no mod, so it blocks no render:
 *   it is returned as unplaced, with its fix, and the walk goes on. so is a mods path that
 *   cannot be read. the stop sweep still refuses the stop on each, so it is never forgotten
 */
export const syncRoleModdedViews = async (
  _input: Record<string, never>,
  context: ContextCli,
): Promise<{
  refusals: Array<{ role: string; error: Error }>;
  skipped: Array<{ role: string; error: Error }>;
  unplaced: Array<{ role: string; error: Error }>;
  changed: string[];
  reverted: string[];
}> => {
  // each mod dir, each stray entry no render can apply, and a mods path that cannot be read,
  //   each named with its fix
  const cwd = context.cwd;
  const {
    modsDir,
    slugs: roleMods,
    strays,
    fault,
  } = getAllRoleModEntries({ cwd });
  const unplacedOfRepo = getAllRoleModFaultsOfModsDir({
    modsDir,
    fault,
    strays,
  });

  // an unmodded repo, with no view left to revert, takes no lock and writes naught
  if (!isRepoModded({ roleMods }, context))
    return {
      refusals: [],
      skipped: [],
      unplaced: unplacedOfRepo,
      changed: [],
      reverted: [],
    };

  // every writer of a role's kind dirs takes turns, so no swap ever sees another's half
  const synced = await withRoleViewLock({ cwd }, () =>
    syncRoleModdedViewsWithinLock({ roleMods }, context),
  );

  // a refusal a role carries is a skip: that role boots as published until the mod is cured
  return { ...synced, unplaced: [...unplacedOfRepo, ...synced.unplaced] };
};
