import { ConstraintError } from 'helpful-errors';

import type { Role } from '@src/domain.objects/Role';
import type { RoleRegistry } from '@src/domain.objects/RoleRegistry';

/**
 * .what = finds the first matching role across registries
 * .why = ensures there is exactly one role match; fails if ambiguous or missing
 */
export const assureFindRole = ({
  registries,
  slug,
}: {
  registries: RoleRegistry[];
  slug: string;
}): Role => {
  const matches = registries
    .flatMap((r) => r.roles)
    .filter((r) => r.slug === slug);
  if (matches.length === 0) {
    // each as it can be given, once, though two repos may have it
    const roles = Array.from(
      new Set(
        registries.flatMap((registry) =>
          registry.roles.flatMap((role) => [role.slug]),
        ),
      ),
    );
    ConstraintError.throw(`no role named "${slug}" found in any registry`, {
      slug,
      roles,
      hint:
        roles.length > 0
          ? 'use one of these roles'
          : 'no role is declared yet; return one from getRoleRegistries() in the file that --config names, which is rhachet.use.ts unless you name another',
    });
  }
  if (matches.length > 1)
    ConstraintError.throw(
      `multiple roles named "${slug}" found across registries`,
      {
        slug,
        repos: registries.flatMap((registry) =>
          registry.roles.some((role) => role.slug === slug)
            ? [registry.slug]
            : [],
        ),
        hint: 'a role is found by its slug alone here, so return only one of these repos from getRoleRegistries()',
      },
    );
  return matches[0]!;
};
