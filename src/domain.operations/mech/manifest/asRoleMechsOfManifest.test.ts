import type { RoleSkillFound } from '@src/domain.objects/RoleSkill';

import { asRoleMechsOfManifest } from './asRoleMechsOfManifest';

const ROLE = { repo: '.this', role: 'any' };
const COMMAND = 'shell://repo=.this/role=any/file=inits/check.sh';

const asFound = (slug: string): RoleSkillFound => ({
  ...ROLE,
  slug,
  path: `/repo/skills/${slug}.sh`,
});

/** a budget no one wrote a key of */
const NAUGHT = {
  time: { wall: null, cpu: null },
  iron: {
    cpu: { rate: null },
    ram: { size: null },
    disk: { size: null, rate: null },
  },
  proc: { width: null, depth: null },
  reason: null,
};

describe('asRoleMechsOfManifest', () => {
  test('a skill with a keeper and a budget, and one trigg of each kind', () => {
    const mechs = asRoleMechsOfManifest({
      ...ROLE,
      skills: [asFound('use.testdb')],
      manifest: {
        budget: { per: { default: { time: { wall: 'PT15S' } } } },
        skills: {
          'use.testdb': {
            keeper: { reason: 'tests share it' },
            budget: { iron: { ram: { size: 'GiB 1' } }, reason: 'as measured' },
          },
        },
        triggs: {
          hook: [
            {
              source: 'hook://brain.onTool',
              filter: { what: 'Write|Edit', when: 'after' },
              invoke: 'rhx eco.lint',
            },
          ],
          cron: [
            {
              source: 'rhx get cron://PT1H --output echo',
              invoke: 'rhx eco.digest',
              budget: { time: { wall: 'PT2M' } },
            },
          ],
          sock: [
            {
              source: 'rhx get sock://github.events --output echo',
              filter: null,
              invoke: 'rhx eco.react',
            },
          ],
        },
      },
    });
    expect(mechs.skills).toEqual([
      {
        ...ROLE,
        slug: 'use.testdb',
        path: '/repo/skills/use.testdb.sh',
        keeper: { reason: 'tests share it' },
        budget: {
          ...NAUGHT,
          iron: { ...NAUGHT.iron, ram: { size: 'GiB 1' } },
          reason: 'as measured',
        },
      },
    ]);
    expect(mechs.triggs).toEqual([
      {
        ...ROLE,
        kind: 'hook',
        source: 'hook://brain.onTool',
        filter: { what: 'Write|Edit', when: 'after' },
        invoke: 'rhx eco.lint',
        budget: null,
      },
      {
        ...ROLE,
        kind: 'cron',
        source: 'rhx get cron://PT1H --output echo',
        filter: null,
        invoke: 'rhx eco.digest',
        budget: { ...NAUGHT, time: { wall: 'PT2M', cpu: null } },
      },
      {
        ...ROLE,
        kind: 'sock',
        source: 'rhx get sock://github.events --output echo',
        filter: null,
        invoke: 'rhx eco.react',
        budget: null,
      },
    ]);
    expect(mechs.budget).toEqual({
      sum: NAUGHT,
      per: {
        default: { ...NAUGHT, time: { wall: 'PT15S', cpu: null } },
        maximum: NAUGHT,
      },
    });
    expect(mechs.commands).toEqual([]);
    expect(mechs.namesUnfound).toEqual([]);
  });

  test('no manifest: each skill of the dir, by name, with no word on it, and no trigg', () => {
    const mechs = asRoleMechsOfManifest({
      ...ROLE,
      skills: [asFound('b'), asFound('a')],
      manifest: null,
    });
    expect(mechs.skills).toEqual([
      { ...asFound('a'), keeper: null, budget: null },
      { ...asFound('b'), keeper: null, budget: null },
    ]);
    expect(mechs.triggs).toEqual([]);
    expect(mechs.budget.per.maximum).toEqual(NAUGHT);
  });

  test('a skill the manifest does not name is there, and one with no file is given back apart', () => {
    const mechs = asRoleMechsOfManifest({
      ...ROLE,
      skills: [asFound('here')],
      manifest: { skills: { gone: { keeper: { reason: 'it was up' } } } },
    });
    expect(mechs.skills).toEqual([
      { ...asFound('here'), keeper: null, budget: null },
    ]);
    expect(mechs.namesUnfound).toEqual(['gone']);
  });

  test("another role's skill of the same name is no skill of this one", () => {
    const mechs = asRoleMechsOfManifest({
      ...ROLE,
      skills: [{ ...asFound('a'), role: 'mechanic' }],
      manifest: { skills: { a: {} } },
    });
    expect(mechs.skills).toEqual([]);
    expect(mechs.namesUnfound).toEqual(['a']);
  });

  test('a hook that is a plain command, by its address, is no skill', () => {
    const mechs = asRoleMechsOfManifest({
      ...ROLE,
      skills: [],
      manifest: {
        skills: { [COMMAND]: { budget: { time: { wall: 'PT1S' } } } },
      },
    });
    expect(mechs.commands).toEqual([
      {
        address: COMMAND,
        keeper: null,
        budget: { ...NAUGHT, time: { wall: 'PT1S', cpu: null } },
      },
    ]);
    expect(mechs.skills).toEqual([]);
    expect(mechs.namesUnfound).toEqual([]);
  });
});
