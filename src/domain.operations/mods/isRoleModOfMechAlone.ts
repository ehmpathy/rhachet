import { asPathRelPosix } from '@src/infra/filesystem/asPathRelPosix';
import { getAllFilesFromDir } from '@src/infra/filesystem/getAllFilesFromDir';

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { isRoleModFileLitter } from './isRoleModFileLitter';

/**
 * .what = whether a mod dir has a `mech.yml` and no more
 * .why = such a mod changes what a role's skills may cost, and no brief and no skill of it. so it needs
 *   no `boot.yml`, has no view, and is never refused as a mod of briefs: a person writes one to lift a
 *   limit, and it may not lock a brain out (`rule.forbid.blocks-on-enrollment`)
 *
 * .note = with no `mech.yml` there, no file is listed: a repo with none pays one stat per mod
 */
export const isRoleModOfMechAlone = (input: { modDir: string }): boolean => {
  const { modDir } = input;
  if (!existsSync(join(modDir, 'mech.yml'))) return false;
  return getAllFilesFromDir({ dir: modDir })
    .flatMap((file) => [asPathRelPosix({ from: modDir, to: file })])
    .every((path) => path === 'mech.yml' || isRoleModFileLitter({ path }));
};
