import type { ContextCli } from '@src/domain.objects/ContextCli';
import { getAllLinkedRoleRefs } from '@src/domain.operations/role/getAllLinkedRoleRefs';

import { isRoleModdedViewRecordPresent } from './isRoleModdedViewRecordPresent';

/**
 * .what = whether the repo has a mod dir, or a modded view a mod left behind
 * .why = an unmodded repo, with no view left to revert, has no view to put in step
 */
export const isRepoModded = (
  input: { roleMods: string[] },
  context: ContextCli,
): boolean =>
  input.roleMods.length > 0 ||
  getAllLinkedRoleRefs({}, context).some((ref) =>
    isRoleModdedViewRecordPresent({ cwd: context.cwd, ref }),
  );
