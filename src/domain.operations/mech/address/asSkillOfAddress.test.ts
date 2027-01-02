import { genSampleRoleSkillFound } from '@src/.test/assets/genSampleRoleSkillFound';

import { asSkillAddress } from './asSkillAddress';
import { asSkillOfAddress } from './asSkillOfAddress';

describe('asSkillOfAddress', () => {
  const skills = [
    genSampleRoleSkillFound({ repo: 'surf', role: 'coach', slug: 'wax.board' }),
    genSampleRoleSkillFound({
      repo: 'surf',
      role: 'coach',
      slug: 'check.tide',
    }),
    genSampleRoleSkillFound({ repo: '.this', role: 'any', slug: 'check.tide' }),
  ];

  test('an address, there and back, its skill found or not', () => {
    const address = asSkillAddress({
      repo: 'surf',
      role: 'coach',
      skill: 'gone.since',
    });
    expect(address).toEqual('skill://repo=surf/role=coach/skill=gone.since');
    expect(asSkillOfAddress({ address, skills })).toEqual({
      mech: { kind: 'skill', repo: 'surf', role: 'coach', skill: 'gone.since' },
      lack: null,
    });
  });

  test("a plain command's address, by its file, and by its hash", () => {
    const base = 'shell://repo=surf/role=coach';
    expect(
      asSkillOfAddress({ address: `${base}/file=inits/a.b/c.sh`, skills }).mech,
    ).toEqual({
      kind: 'shell',
      repo: 'surf',
      role: 'coach',
      file: 'inits/a.b/c.sh',
    });
    expect(
      asSkillOfAddress({ address: `${base}/call=0a1b2c3d`, skills }).mech,
    ).toEqual({ kind: 'shell', repo: 'surf', role: 'coach', call: '0a1b2c3d' });
  });

  test('a bare name that one role has', () => {
    expect(asSkillOfAddress({ address: 'wax.board', skills }).mech).toEqual({
      kind: 'skill',
      repo: 'surf',
      role: 'coach',
      skill: 'wax.board',
    });
  });

  test('a bare name that two roles have: each address is named', () => {
    const { mech, lack } = asSkillOfAddress({ address: 'check.tide', skills });
    expect(mech).toEqual(null);
    expect(lack).toContain('skill://repo=surf/role=coach/skill=check.tide');
    expect(lack).toContain('skill://repo=.this/role=any/skill=check.tide');
  });

  test('a bare name that no role has: the nearest is named, once', () => {
    const { mech, lack } = asSkillOfAddress({ address: 'check.tides', skills });
    expect(mech).toEqual(null);
    expect(lack).toContain('did you mean check.tide?');
  });

  test('a name near to none, and an address of another kind', () => {
    expect(asSkillOfAddress({ address: 'x', skills }).lack).toContain(
      'rhx list',
    );
    for (const address of [
      'cron://PT1H',
      'skill://repo=surf/role=coach',
      'skill://repo=surf/role=coach/skill=',
      'shell://repo=surf/role=coach/call=xyz',
    ])
      expect(asSkillOfAddress({ address, skills }).lack).toContain(
        "no skill's address",
      );
  });
});
