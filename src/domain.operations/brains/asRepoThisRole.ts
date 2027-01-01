import type { HasRepo } from '@src/domain.objects/HasRepo';
import type { Role } from '@src/domain.objects/Role';
import type { RoleHooksOnBrain } from '@src/domain.objects/RoleHooksOnBrain';

import { join } from 'node:path';

/**
 * .what = a `.this` role, as the hook sync sees it — its slug and its hooks, null for none
 * .why = a repo-local role has no package and no registry, so it is built from its dir.
 *        the sync reads only `repo`, `slug`, and `hooks`; the rest are empty by truth
 */
export const asRepoThisRole = (input: {
  gitroot: string;
  roleSlug: string;
  onBrain: RoleHooksOnBrain | null;
}): HasRepo<Role> => {
  const roleDir = join(
    input.gitroot,
    '.agent',
    'repo=.this',
    `role=${input.roleSlug}`,
  );
  return {
    slug: input.roleSlug,
    name: input.roleSlug,
    purpose: `the repo's own ${input.roleSlug} role`,
    readme: { uri: join(roleDir, 'readme.md') },
    traits: [],
    skills: { dirs: [] },
    briefs: { dirs: [] },
    ...(input.onBrain && { hooks: { onBrain: input.onBrain } }),
    repo: '.this',
  };
};
