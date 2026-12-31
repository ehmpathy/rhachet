import type { RoleLinkRefAtFocus } from '@src/domain.objects/RoleLinkRefAtFocus';
import { getAllRoleBootSpecsReadable } from '@src/domain.operations/role/getAllRoleBootSpecsReadable';

import { isAlwaysShed } from './isAlwaysShed';

/**
 * .what = the focused roles whose focus sheds the role's `always` block, by slug
 * .why = a subject may opt out of `always`, and the receipt says so, so the shed is never a
 *        surprise to the human who enrolled the focus
 *
 * .note = only a focused ref reads its spec; a whole role never sheds
 */
export const getAllRolesAtFocusAlwaysShed = (input: {
  refs: RoleLinkRefAtFocus[];
  repoPath: string;
}): string[] =>
  getAllRoleBootSpecsReadable({
    refs: input.refs.filter((ref) => ref.subjects !== null),
    repoPath: input.repoPath,
  }).flatMap(({ ref, config }) =>
    config !== null && isAlwaysShed({ config, subjects: ref.subjects })
      ? [ref.role]
      : [],
  );
