import { asRoleMechManifestModded } from './asRoleMechManifestModded';
import { asRoleMechManifestOfYaml } from './asRoleMechManifestOfYaml';

const asModded = (input: { role: string[]; mod: string[] }) =>
  asRoleMechManifestModded({
    role: asRoleMechManifestOfYaml({
      text: input.role.join('\n'),
      file: 'theirs.yml',
      owner: 'package',
    }),
    mod: asRoleMechManifestOfYaml({
      text: input.mod.join('\n'),
      file: 'mine.yml',
      owner: 'here',
    }),
  });

const ROLE = [
  'budget:',
  '  time: { wall: PT5S, cpu: PT4S }',
  'skills:',
  "  a: { budget: { time: { wall: PT1S }, reason: 'p95 is 0.4 s' } }",
  "  b: { keeper: { reason: 'it is up' } }",
  'triggs:',
  '  cron:',
  '    - { source: rhx get cron://PT1H --output echo, invoke: rhx a }',
];

describe('asRoleMechManifestModded', () => {
  test('a mod that says naught changes naught', () => {
    const { manifest, faults } = asModded({ role: ROLE, mod: [''] });
    expect(faults).toEqual([]);
    expect(manifest).toEqual(
      asRoleMechManifestOfYaml({
        text: ROLE.join('\n'),
        file: 'theirs.yml',
        owner: 'package',
      }).manifest,
    );
  });

  test('key by key: one raised value costs no other, and each place is where it was written', () => {
    const { manifest, places, faults } = asModded({
      role: ROLE,
      mod: [
        'budget: { time: { wall: PT9S } }',
        'skills:',
        "  a: { budget: { time: { cpu: PT2S } }, keeper: { reason: 'a daemon' } }",
        '  c: { budget: { time: { wall: PT3S } } }',
      ],
    });
    expect(faults).toEqual([]);
    expect(manifest.budget).toEqual({
      per: { maximum: { time: { wall: 'PT9S', cpu: 'PT4S' } } },
    });
    expect(manifest.skills).toEqual({
      a: {
        keeper: { reason: 'a daemon' },
        budget: {
          time: { wall: 'PT1S', cpu: 'PT2S' },
          reason: 'p95 is 0.4 s',
        },
      },
      b: { keeper: { reason: 'it is up' } },
      c: { budget: { time: { wall: 'PT3S' } } },
    });
    expect(places['skills.a.budget.time.wall']?.file).toEqual('theirs.yml');
    expect(places['skills.a.budget.time.cpu']?.file).toEqual('mine.yml');
    expect(places['budget.per.maximum.time.wall']).toEqual({
      file: 'mine.yml',
      line: 1,
      place: 'budget.time.wall',
      owner: 'here',
    });
  });

  test('a trigg in a mod is ignored, and named by its line; the role keeps its own', () => {
    const { manifest, faults } = asModded({
      role: ROLE,
      mod: [
        'triggs:',
        '  cron:',
        '    - { source: rhx get cron://P1D --output echo, invoke: rhx b }',
      ],
    });
    expect(manifest.triggs?.cron).toHaveLength(1);
    expect(manifest.triggs?.cron?.[0]?.invoke).toEqual('rhx a');
    expect(faults).toHaveLength(1);
    expect(faults).toMatchSnapshot();
  });
});
