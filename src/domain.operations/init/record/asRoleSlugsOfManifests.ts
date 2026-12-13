import type { RoleSlug } from '@src/domain.objects/RoleSlug';

/**
 * .what = the slug of every role the installed role packages declare
 * .why = the record converge must know which package roles exist, to keep or drop each one
 */
export const asRoleSlugsOfManifests = (input: {
  manifests: { roles: { slug: RoleSlug }[] }[];
}): RoleSlug[] =>
  input.manifests.flatMap((manifest) =>
    manifest.roles.map((role) => role.slug),
  );
