import type { HasRepo } from '@src/domain.objects/HasRepo';
import { Role } from '@src/domain.objects/Role';
import type { RoleHooksOnBrain } from '@src/domain.objects/RoleHooksOnBrain';

/**
 * .what = a sample linked role that declares brain hooks, and naught else of note
 * .why = hook and mech transformers read only a role's repo, slug and hooks; each test
 *   names those and takes inert defaults for the rest
 */
export const genSampleRoleWithHooks = (input: {
  repo: string;
  slug: string;
  onBrain: RoleHooksOnBrain;
}): HasRepo<Role> => {
  const role = new Role({
    slug: input.slug,
    name: input.slug,
    purpose: `a sample ${input.slug} role`,
    readme: { uri: '/absent/readme.md' },
    traits: [],
    skills: { dirs: [], refs: [] },
    briefs: { dirs: [] },
    hooks: { onBrain: input.onBrain },
  });
  return { ...role, repo: input.repo };
};
