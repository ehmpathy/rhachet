import type { RoleSkillFound } from '@src/domain.objects/RoleSkill';

/**
 * .what = a skill as its file alone shows it, for a test
 * .why = each test names only what it is about
 */
export const genSampleRoleSkillFound = (
  input: Partial<RoleSkillFound>,
): RoleSkillFound => ({
  repo: '.this',
  role: 'any',
  slug: 'say-hello',
  path: '/repo/.agent/repo=.this/role=any/skills/say-hello.sh',
  ...input,
});
