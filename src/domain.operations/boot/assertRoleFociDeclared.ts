import type { RoleLinkRefAtFocus } from '@src/domain.objects/RoleLinkRefAtFocus';
import { getAllRoleBootSpecsReadable } from '@src/domain.operations/role/getAllRoleBootSpecsReadable';
import { isRoleSpecifierMatch } from '@src/domain.operations/roles/isRoleSpecifierMatch';

import { assertRoleFocusDeclared } from './assertRoleFocusDeclared';

/**
 * .what = refuses a focus that the caller typed and its role does not declare, before any write
 * .why = enroll names a roleset, then writes an actor dir and a manifest. a typo must halt before the first of
 *        those, so it leaves the repo as it found it
 *
 * .note = a focus that was recorded before is not checked here: a role that dropped it since is that role's fault,
 *         and stops no enroll (`rule.forbid.blocks-on-enrollment`). the render leaves the role out of the boot, and
 *         names it with its fix. so too for a role whose `boot.yml` can't be read
 */
export const assertRoleFociDeclared = (input: {
  refs: RoleLinkRefAtFocus[];
  rolesFocusTyped: string[];
  repoPath: string;
}): void =>
  getAllRoleBootSpecsReadable({
    refs: input.refs.filter(
      (ref) =>
        ref.subjects !== null &&
        input.rolesFocusTyped.some((role) =>
          isRoleSpecifierMatch({ left: role, right: ref.role }),
        ),
    ),
    repoPath: input.repoPath,
  }).forEach(({ ref, config }) =>
    assertRoleFocusDeclared({
      slugRole: ref.role,
      subjects: ref.subjects,
      config,
      focusFrom: 'typed',
    }),
  );
