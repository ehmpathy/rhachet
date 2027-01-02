import type { RoleLinkRefAtFocus } from '@src/domain.objects/RoleLinkRefAtFocus';
import { getAllRoleBootSpecsReadable } from '@src/domain.operations/role/getAllRoleBootSpecsReadable';

import { asRoleSubjectsUndeclared } from './asRoleSubjectsUndeclared';

/**
 * .what = the focused roles whose focus names a subject that the role does not declare, by slug
 * .why = the render leaves such a role out of the boot. a focus receipt written before any render
 *        (`rhx init --roles x::gone`, as the replay runs it) must know that, so it never reads as applied
 */
export const getAllRolesAtFocusUndeclared = (input: {
  refs: RoleLinkRefAtFocus[];
  repoPath: string;
}): string[] =>
  getAllRoleBootSpecsReadable({
    refs: input.refs.filter((ref) => ref.subjects !== null),
    repoPath: input.repoPath,
  }).flatMap(({ ref, config }) =>
    asRoleSubjectsUndeclared({ subjects: ref.subjects, config }).length > 0
      ? [ref.role]
      : [],
  );
