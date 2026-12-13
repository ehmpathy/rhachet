import type { BrainSlug } from '@src/domain.objects/BrainSlug';
import type { RoleSlug } from '@src/domain.objects/RoleSlug';

import { readFileSync } from 'node:fs';
import { asActorOndiskManifestFromJson } from './asActorOndiskManifestFromJson';

/**
 * .what = read ONE enrolled actor's `actor.json` manifest: its brain, roles, delta and
 *         rolesCurated flag
 * .why = one owner of the read, so `getAllActorsOndisk` (the enumerate path),
 *        `getOneActorOndiskByExid` (the direct path) and the repo actor record never drift
 *        on how a manifest is validated (`asActorOndiskManifestFromJson`)
 *
 * .note = the repoPath and exid of the actor come from the dir the caller already holds
 * .note = a corrupt or too-new manifest throws a MalfunctionError; an absent manifest throws
 *   the read's own ENOENT, so a caller that wants "absent => null" wraps the call in
 *   `withAbsentAsNull` (an absent manifest is a benign half-built dir, not a corruption)
 */
export const getOneActorOndiskManifest = (input: {
  manifestPath: string;
  exid: string;
}): {
  brain: BrainSlug;
  roles: RoleSlug[];
  rolesDelta: string[] | null;
  rolesCurated: boolean;
} =>
  asActorOndiskManifestFromJson({
    raw: readFileSync(input.manifestPath, 'utf8'),
    manifestPath: input.manifestPath,
    exid: input.exid,
  });
