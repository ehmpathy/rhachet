import { ContextCli } from '@src/domain.objects/ContextCli';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import { discoverLinkedRoles } from '@src/domain.operations/role/discoverLinkedRoles';
import { getNativeRoleSlugs } from '@src/domain.operations/role/getNativeRoleSlugs';

/**
 * .what = each role that has a dir under `.agent/`, this repo's own first, in one order on any disk
 * .why = a mech is a role's by its dir alone, whether or not that role has a `boot.yml`
 */
export const getAllRoleRefsWithDir = (input: {
  gitroot: string;
}): RoleLinkRef[] => {
  const context = new ContextCli({
    cwd: input.gitroot,
    gitroot: input.gitroot,
  });
  const asOrder = (ref: RoleLinkRef): string => `${ref.repo}/${ref.role}`;
  return [
    ...Array.from(getNativeRoleSlugs({}, context).sort(), (role) => ({
      repo: '.this',
      role,
    })),
    ...discoverLinkedRoles({}, context).sort((a, b) =>
      asOrder(a) < asOrder(b) ? -1 : 1,
    ),
  ];
};
