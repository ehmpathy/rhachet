import { asRoleModDir } from '@src/domain.operations/role/asRoleModDir';

import { existsSync } from 'node:fs';
import { isRoleModOfMechAlone } from './isRoleModOfMechAlone';

/**
 * .what = whether `.agent/repo=.mods/role=<role>/` is on disk, and mods a brief or a skill
 * .why = a boot reads the mod spec only where a mod of its slug exists, so an unmodded repo
 *        pays no parse and no scan
 *
 * .note = a dir with a `mech.yml` alone has no spec to read
 */
export const isRoleModDirPresent = (input: {
  cwd: string;
  role: string;
}): boolean => {
  const modDir = asRoleModDir(input);
  return existsSync(modDir) && !isRoleModOfMechAlone({ modDir });
};
