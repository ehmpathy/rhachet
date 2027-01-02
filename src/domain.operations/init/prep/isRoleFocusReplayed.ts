import { ContextCli } from '@src/domain.objects/ContextCli';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import { isRoleSpecifierMatch } from '@src/domain.operations/roles/isRoleSpecifierMatch';

import { getAllRoleFociOfPrepareRhachet } from './getAllRoleFociOfPrepareRhachet';

/**
 * .what = whether the `prepare:rhachet` replay names a focus of this role
 * .why = each install records what that line names. so where it names the role, a focus is mended only once the
 *        line is rewritten too, which is `rhx init --prep`
 */
export const isRoleFocusReplayed = (input: {
  ref: RoleLinkRef;
  cwd: string;
}): boolean =>
  getAllRoleFociOfPrepareRhachet(
    {},
    new ContextCli({ cwd: input.cwd, gitroot: input.cwd }),
  ).some(({ role }) =>
    isRoleSpecifierMatch({
      left: role,
      right: `${input.ref.repo}/${input.ref.role}`,
    }),
  );
