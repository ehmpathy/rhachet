import { ConstraintError } from 'helpful-errors';

import type { ContextCli } from '@src/domain.objects/ContextCli';
import type { RoleSpecifier } from '@src/domain.objects/RoleSpecifier';
import { getOneRoleSlugNearest } from '@src/domain.operations/roles/getOneRoleSlugNearest';
import { parseRoleSpecifier } from '@src/domain.operations/roles/parseRoleSpecifier';

/**
 * .what = refuse an unqualified `+x` that names no `.this` role and no package role, but sits
 *         near a `.this` role — a lens typo
 * .why = an unqualified slug no `.this` dir has goes to the package lookup, which knows only
 *        package roles; its refusal could never offer `persona.carol` for `+persona.carl`
 *
 * .note = the package manifests load only when an addition is near a `.this` slug, so a
 *         routine init pays naught for this check
 */
export const assertInitAdditionsNotLensTypos = async (
  input: { additions: RoleSpecifier[]; slugsThis: string[] },
  context: ContextCli,
): Promise<void> => {
  // the unqualified additions no `.this` dir has, each beside its nearest `.this` slug
  const suspects = input.additions
    .map((specifier) => parseRoleSpecifier({ specifier }))
    .filter((parsed) => parsed.repo === null)
    .filter((parsed) => !input.slugsThis.includes(parsed.role))
    .map((parsed) => ({
      role: parsed.role,
      nearest: getOneRoleSlugNearest({
        role: parsed.role,
        candidates: input.slugsThis,
      }),
    }))
    .filter((suspect) => suspect.nearest !== null);
  if (suspects.length === 0) return;

  // a suspect that an installed package declares is a real package role, never a typo
  const { getRoleRegistriesByConfigImplicit } = await import(
    '@src/domain.operations/config/getRoleRegistriesByConfigImplicit'
  );
  const { manifests } = await getRoleRegistriesByConfigImplicit(context);
  const slugsPackage = manifests.flatMap((manifest) =>
    manifest.roles.map((role) => role.slug),
  );
  const typo = suspects.find((suspect) => !slugsPackage.includes(suspect.role));
  if (!typo) return;
  throw new ConstraintError(
    `role "${typo.role}" not found, did you mean "${typo.nearest}"?`,
    {
      role: typo.role,
      hint: `rhx init +${typo.nearest}`,
    },
  );
};
