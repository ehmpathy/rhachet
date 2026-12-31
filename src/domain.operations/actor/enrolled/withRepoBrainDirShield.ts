import { withBrainDirSettingsShield } from '@src/domain.operations/actor/enrolled/withBrainDirSettingsShield';
import { getHomeDir } from '@src/infra/getHomeDir';

import { lstatSync, realpathSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = run logic inside the settings shield of the brain dir `<repo>/.claude` reaches,
 *         when that dir is in the layout; else run it bare
 * .why = the arrow is the only way an adapter's write by name can reach the grove
 */
export const withRepoBrainDirShield = async <T>(
  input: { repoPath: string },
  logic: () => Promise<T>,
): Promise<T> => {
  // read the realpath of `<repo>/.claude` once, then probe and shield that one dir — so a swap
  //   of the reach path between the probe and the shield cannot point them at two dirs
  const brainDir = getRealpathOrNull({
    path: join(input.repoPath, '.claude'),
  });
  // 🔴 the layout reach path is the signal, never the grove arrow: a box with no
  //   `~/.claude/settings.json` has no arrow, and there an old adapter's write by name
  //   would land in a real `settings.json` the clone never reads
  const isLayoutReach =
    isSymlinkAt({ path: join(input.repoPath, '.claude') }) ||
    (!!brainDir && isSymlinkAt({ path: join(brainDir, 'settings.json') }));
  if (!brainDir || !isLayoutReach) return logic();
  return withBrainDirSettingsShield(
    { repoPath: input.repoPath, brainDir, home: getHomeDir() },
    logic,
  );
};

/**
 * .what = a path's realpath, or null when it is absent
 * .note = only ENOENT means absent; every other errno surfaces (failhide)
 */
const getRealpathOrNull = (input: { path: string }): string | null => {
  try {
    return realpathSync(input.path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === 'ENOENT') return null;
    throw error;
  }
};

/**
 * .what = whether a symlink sits at a path (absent reads as no)
 */
const isSymlinkAt = (input: { path: string }): boolean =>
  !!lstatSync(input.path, { throwIfNoEntry: false })?.isSymbolicLink();
