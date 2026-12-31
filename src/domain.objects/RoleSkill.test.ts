import { MechBudget } from './mech/MechBudget';
import { RoleSkill } from './RoleSkill';

describe('RoleSkill', () => {
  test('a skill is told apart by its repo, its role, and its name', () => {
    expect(RoleSkill.unique).toEqual(['repo', 'role', 'slug']);
  });

  test('its budget is one, with each key there', () => {
    const skill = new RoleSkill({
      repo: '.this',
      role: 'any',
      slug: 'eco.burn',
      path: '/repo/skills/eco.burn.sh',
      keeper: null,
      budget: {
        time: { wall: 'PT15S', cpu: null },
        iron: {
          cpu: { rate: null },
          ram: { size: 'MiB 512' },
          disk: { size: null, rate: null },
        },
        proc: { width: null, depth: null },
        reason: null,
      },
    });
    expect(skill.budget).toBeInstanceOf(MechBudget);
    expect(skill.budget?.iron.ram.size).toEqual('MiB 512');
  });
});
