import type { BrainSlug } from '@src/domain.objects/BrainSlug';
import type { RoleSlug } from '@src/domain.objects/RoleSlug';

import { ACTOR_MANIFEST_SCHEMA_VERSION } from './constants';

/**
 * .what = the canonical text of one actor's `actor.json`
 * .why = one owner of the format, so the writer and the converge's "is the file canonical?"
 *        check can never disagree
 *
 * .note = two-space indent, one role per line: the repo actor record is tracked, so a role
 *   added or dropped reads as one line in a diff, and two branches that each add a role
 *   merge clean or conflict on the line itself
 */
export const asActorOndiskManifestText = (input: {
  brain: BrainSlug;
  roles: RoleSlug[];
  rolesDelta: string[] | null;
  rolesCurated: boolean;
}): string =>
  JSON.stringify(
    {
      schemaVersion: ACTOR_MANIFEST_SCHEMA_VERSION,
      brain: input.brain,
      roles: input.roles,
      rolesDelta: input.rolesDelta,
      ...(input.rolesCurated ? { rolesCurated: true } : {}),
    },
    null,
    2,
  ) + '\n';
