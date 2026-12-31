import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import { toRolePackageFromRepo } from '@src/domain.objects/RoleSupplierSlug';

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { asRepoSlugKind } from './asRepoSlugKind';

/**
 * .what = the package a role comes from: its name, and its root under this repo's
 *   `node_modules`, or a null root where it is not installed
 * .why = each reader of a role's package asks one operation, so none disagrees on where it is
 *
 * .note = null for a `repo=.this` role, or a mod: neither comes from a package
 * .note = by files alone, never an import, so a package that won't load is still found
 */
export const getOneRolePackage = (input: {
  ref: Pick<RoleLinkRef, 'repo'>;
  gitroot: string;
}): { name: string; root: string | null } | null => {
  if (asRepoSlugKind({ slug: input.ref.repo }) !== 'package') return null;
  const name = toRolePackageFromRepo(input.ref.repo);
  const root = join(input.gitroot, 'node_modules', name);

  // a link that leads nowhere reads as absent, since existsSync follows it
  return { name, root: existsSync(root) ? root : null };
};
