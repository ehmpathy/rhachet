import { asRoleMechManifestModded } from './asRoleMechManifestModded';
import { asRoleMechManifestOfYaml } from './asRoleMechManifestOfYaml';

const asModded = (input: { role: string[]; mod: string[] }) =>
  asRoleMechManifestModded({
    role: asRoleMechManifestOfYaml({
      text: input.role.join('\n'),
      file: 'theirs.yml',
      owner: 'package',
      by: 'role',
    }),
    mod: asRoleMechManifestOfYaml({
      text: input.mod.join('\n'),
      file: 'mine.yml',
      owner: 'here',
      by: 'mod',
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
        by: 'role',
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

  test("[i004] a trigg the role wrote takes the mod's budget, key by key, found by its source and invoke with no filter to write", () => {
    const { manifest, places, faults } = asModded({
      role: [
        'triggs:',
        '  hook:',
        '    - source: hook://brain.onTool',
        "      filter: { what: 'Write', when: before }",
        '      invoke: rhx a',
        "      budget: { time: { wall: PT1S, cpu: PT1S }, reason: 'p95 is 0.4 s' }",
        '    - { source: hook://brain.onStop, filter: null, invoke: rhx a }',
      ],
      mod: [
        'triggs:',
        '  hook:',
        '    - source: hook://brain.onTool',
        '      invoke: rhx a',
        "      budget: { time: { wall: PT3S }, reason: 'p95 is 2.1 s here' }",
      ],
    });
    expect(faults).toEqual([]);
    expect(manifest.triggs?.hook).toEqual([
      {
        source: 'hook://brain.onTool',
        filter: { what: 'Write', when: 'before' },
        invoke: 'rhx a',
        budget: {
          time: { wall: 'PT3S', cpu: 'PT1S' },
          reason: 'p95 is 2.1 s here',
        },
      },
      { source: 'hook://brain.onStop', filter: null, invoke: 'rhx a' },
    ]);
    const place = 'triggs.hook[hook://brain.onTool · rhx a].budget.time';
    expect(places[`${place}.wall`]?.file).toEqual('mine.yml');
    expect(places[`${place}.cpu`]?.file).toEqual('theirs.yml');
  });

  test("a mod's `filter` is ignored alone, and named: its budget still binds, and the role's filter stays", () => {
    const { faults, manifest } = asRoleMechManifestOfYaml({
      text: [
        'triggs:',
        '  hook:',
        '    - source: hook://brain.onTool',
        "      filter: { what: 'Edit', when: before }",
        '      invoke: rhx a',
        '      budget: { time: { wall: PT3S } }',
      ].join('\n'),
      file: 'mine.yml',
      owner: 'here',
      by: 'mod',
    });
    expect(manifest.triggs?.hook?.[0]?.budget).toEqual({
      time: { wall: 'PT3S' },
    });
    expect(faults).toEqual([
      {
        answer: 'ignored',
        file: 'mine.yml',
        line: 4,
        place: 'triggs.hook[hook://brain.onTool · rhx a].filter',
        what: "a mod changes a trigg's `budget` alone, so its `filter` says naught here. take it out",
        binds: 'the `filter` its role wrote',
        owner: 'here',
      },
    ]);
  });

  test('a trigg no role wrote is ignored, and named by its line beside those there are; the role keeps its own', () => {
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
