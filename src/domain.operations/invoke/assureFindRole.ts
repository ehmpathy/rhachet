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
  if (matches.length === 0)
    ConstraintError.throw(`no role named "${slug}" found in any registry`, {
      slug,
      roles: registries.flatMap((registry) =>
        registry.roles.flatMap((role) => [`${registry.slug}/${role.slug}`]),
      ),
      hint: 'use the slug of one of these roles, with no repo before it',
    });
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
        hint: 'a role is found by its slug alone here, so only one of these repos can be in use',
      },
    );
  return matches[0]!;
};
