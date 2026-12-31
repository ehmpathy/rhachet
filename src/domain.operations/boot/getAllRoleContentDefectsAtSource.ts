import type { RoleContentDefect } from '@src/domain.objects/RoleContentDefect';

import { realpathSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/**
 * .what = the real path of a file, or null where it is absent
 * .why = a defect names a file the render read a moment ago; one that vanished since keeps the
 *        path the render saw
 */
const getOneRealPathOrNull = (input: { path: string }): string | null => {
  try {
    return realpathSync(input.path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === 'ENOENT') return null;
    throw error;
  }
};

/**
 * .what = each defect renamed to the file it truly sits in, where a mod supplies that file
 * .why = a modded role's view links each file to its source, so a defect in a mod file reads as
 *        the supplier's under the view path. named at its `.agent/repo=.mods` source, it is the
 *        consumer's to repair, and every surface (birth, stop, roster) says so
 *        (`isRoleContentDefectOfConsumer`)
 *
 * .note = a file that is no mod's keeps the path the render saw
 */
export const getAllRoleContentDefectsAtSource = (input: {
  defects: RoleContentDefect[];
  cwd: string;
}): RoleContentDefect[] => {
  if (input.defects.length === 0) return input.defects;
  const dirModsReal = getOneRealPathOrNull({
    path: join(input.cwd, '.agent', 'repo=.mods'),
  });
  if (dirModsReal === null) return input.defects;
  return input.defects.map((defect) => {
    const real = getOneRealPathOrNull({
      path: join(input.cwd, defect.pathToFile),
    });
    if (real === null || !real.startsWith(`${dirModsReal}${sep}`))
      return defect;
    return {
      ...defect,
      pathToFile: join('.agent', 'repo=.mods', relative(dirModsReal, real)),
    };
  });
};
