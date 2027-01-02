import type { RoleMechManifest } from '@src/domain.objects/mech/RoleMechManifest';
import { asRoleMechManifestModded } from '@src/domain.operations/mech/manifest/asRoleMechManifestModded';
import { asRoleMechManifestOfYaml } from '@src/domain.operations/mech/manifest/asRoleMechManifestOfYaml';

import { asRoleMechManifestCoherent } from './asRoleMechManifestCoherent';

const asRead = (
  lines: string[],
  owner: 'here' | 'package' = 'here',
  by: 'role' | 'mod' = 'role',
) =>
  asRoleMechManifestOfYaml({
    text: lines.join('\n'),
    file: owner === 'here' ? 'mine.yml' : 'theirs.yml',
    owner,
    by,
  });

const asCoherent = (input: {
  role: string[];
  mod?: string[];
  invokesOfKeepers?: string[];
}) => {
  const role = asRead(input.role, input.mod ? 'package' : 'here');
  const { manifest, places } = input.mod
    ? asRoleMechManifestModded({ role, mod: asRead(input.mod, 'here', 'mod') })
    : role;
  return asRoleMechManifestCoherent({
    manifest,
    places,
    callsOfKeepers: (input.invokesOfKeepers ?? []).flatMap((invoke) => [
      { invoke, saidBy: 'here' },
    ]),
  });
};

const KEEPER = "    keeper: { reason: 'it is up' }";

/** one value that can't be kept, and what is left of the rest */
const CASES_FAULT: {
  description: string;
  given: Parameters<typeof asCoherent>[0];
  expect: {
    answer: 'lowered' | 'ignored';
    file: string;
    line: number;
    place: string;
    binds: string;
    manifest: RoleMechManifest;
  };
}[] = [
  {
    description:
      'a skill above the maximum: as written, since its maximum binds',
    given: {
      role: [
        'budget:',
        "  iron: { ram: { size: 'GiB 2' } }",
        "  sum: { iron: { ram: { size: 'GiB 4' } } }",
        'skills:',
        "  a: { budget: { iron: { ram: { size: 'MiB 4096' } } } }",
      ],
    },
    expect: {
      answer: 'lowered',
      file: 'mine.yml',
      line: 5,
      place: 'skills.a.budget.iron.ram.size',
      binds: "budget.iron.ram.size = 'GiB 2'",
      manifest: {
        budget: {
          sum: { iron: { ram: { size: 'GiB 4' } } },
          per: { maximum: { iron: { ram: { size: 'GiB 2' } } } },
        },
        skills: { a: { budget: { iron: { ram: { size: 'MiB 4096' } } } } },
      },
    },
  },
  {
    description: 'a default above the maximum',
    given: {
      role: [
        'budget:',
        '  time: { wall: PT5S }',
        '  per: { default: { time: { wall: PT9S } } }',
      ],
    },
    expect: {
      answer: 'lowered',
      file: 'mine.yml',
      line: 3,
      place: 'budget.per.default.time.wall',
      binds: "budget.time.wall = 'PT5S'",
      manifest: {
        budget: {
          per: {
            default: { time: { wall: 'PT9S' } },
            maximum: { time: { wall: 'PT5S' } },
          },
        },
      },
    },
  },
  {
    description: 'a maximum above the sum: lowered to it',
    given: {
      role: [
        'budget:',
        "  proc: { width: 'TASK 9' }",
        "  sum: { proc: { width: 'TASK 4' } }",
      ],
    },
    expect: {
      answer: 'lowered',
      file: 'mine.yml',
      line: 2,
      place: 'budget.proc.width',
      binds: "budget.sum.proc.width = 'TASK 4'",
      manifest: {
        budget: {
          sum: { proc: { width: 'TASK 4' } },
          per: { maximum: { proc: { width: 'TASK 4' } } },
        },
      },
    },
  },
  {
    description: 'a skill above the sum, with no maximum: lowered to it',
    given: {
      role: [
        "budget: { sum: { iron: { cpu: { rate: 'CORE 2' } } } }",
        "skills: { a: { budget: { iron: { cpu: { rate: 'CORE 3' } } } } }",
      ],
    },
    expect: {
      answer: 'lowered',
      file: 'mine.yml',
      line: 2,
      place: 'skills.a.budget.iron.cpu.rate',
      binds: "budget.sum.iron.cpu.rate = 'CORE 2'",
      manifest: {
        budget: { sum: { iron: { cpu: { rate: 'CORE 2' } } } },
        skills: { a: { budget: { iron: { cpu: { rate: 'CORE 2' } } } } },
      },
    },
  },
  {
    description: "a mod's raise past its role's maximum, by the mod's own line",
    given: {
      role: [
        'budget: { time: { wall: PT5S } }',
        'skills: { a: { budget: { time: { wall: PT1S, cpu: PT1S } } } }',
      ],
      mod: ['skills:', '  a: { budget: { time: { wall: PT9S } } }'],
    },
    expect: {
      answer: 'lowered',
      file: 'mine.yml',
      line: 2,
      place: 'skills.a.budget.time.wall',
      binds: "budget.time.wall = 'PT5S'",
      manifest: {
        budget: { per: { maximum: { time: { wall: 'PT5S' } } } },
        skills: { a: { budget: { time: { wall: 'PT9S', cpu: 'PT1S' } } } },
      },
    },
  },
  {
    description: 'a disk key on a keeper',
    given: {
      role: [
        'skills:',
        '  a:',
        KEEPER,
        "    budget: { time: { wall: PT1S }, iron: { disk: { size: 'GiB 1' } } }",
      ],
    },
    expect: {
      answer: 'ignored',
      file: 'mine.yml',
      line: 4,
      place: 'skills.a.budget.iron.disk.size',
      binds: 'each other key of it, as written',
      manifest: {
        skills: {
          a: {
            keeper: { reason: 'it is up' },
            budget: { time: { wall: 'PT1S' } },
          },
        },
      },
    },
  },
  {
    description: "a mod's disk key on a keeper of a package",
    given: {
      role: ['skills:', '  a:', KEEPER],
      mod: [
        'skills:',
        "  a: { budget: { iron: { disk: { size: 'GiB 1' } } } }",
      ],
    },
    expect: {
      answer: 'ignored',
      file: 'mine.yml',
      line: 2,
      place: 'skills.a.budget.iron.disk.size',
      binds: 'each other key of it, as written',
      manifest: {
        skills: { a: { keeper: { reason: 'it is up' }, budget: {} } },
      },
    },
  },
  {
    description: "a trigg that limits a keeper's box",
    given: {
      role: [
        'triggs:',
        '  cron:',
        '    - source: rhx get cron://PT1H --output echo',
        '      invoke: rhx a',
        '      budget:',
        '        time: { wall: PT1S }',
        "        iron: { ram: { size: 'MiB 1' } }",
      ],
      invokesOfKeepers: ['rhx a'],
    },
    expect: {
      answer: 'ignored',
      file: 'mine.yml',
      line: 7,
      place: 'triggs.cron[cron://PT1H · rhx a].budget.iron.ram.size',
      binds: 'each other key of it, as written',
      manifest: {
        triggs: {
          cron: [
            {
              source: 'rhx get cron://PT1H --output echo',
              invoke: 'rhx a',
              budget: { time: { wall: 'PT1S' } },
            },
          ],
        },
      },
    },
  },
];

const CASES_SOUND: {
  description: string;
  given: Parameters<typeof asCoherent>[0];
}[] = [
  { description: 'naught', given: { role: [''] } },
  {
    description: 'each part just at its whole, across units',
    given: {
      role: [
        'budget:',
        "  iron: { ram: { size: 'GiB 2' } }",
        "  sum: { iron: { ram: { size: 'MiB 2048' } } }",
        "  per: { default: { iron: { ram: { size: 'GiB 2' } } } }",
        "skills: { a: { budget: { iron: { ram: { size: 'MiB 2048' } } } } }",
      ],
    },
  },
  {
    description: 'a mod that raises the maximum beside the value',
    given: {
      role: ['budget: { time: { wall: PT5S } }'],
      mod: [
        'budget: { time: { wall: PT9S } }',
        'skills: { a: { budget: { time: { wall: PT9S } } } }',
      ],
    },
  },
  {
    description: "a mod's `keeper` on a package's skill that has a disk key",
    given: {
      role: [
        "skills: { a: { budget: { iron: { disk: { size: 'GiB 1' } } } } }",
      ],
      mod: ['skills:', '  a:', KEEPER],
    },
  },
  {
    description: "a mod's maximum below what its package gave a skill",
    given: {
      role: ['skills: { a: { budget: { time: { wall: PT2S } } } }'],
      mod: ['budget: { time: { wall: PT1S } }'],
    },
  },
  {
    description: "a mod's sum below what its package gave a skill",
    given: {
      role: ["skills: { a: { budget: { iron: { ram: { size: 'GiB 2' } } } } }"],
      mod: ["budget: { sum: { iron: { ram: { size: 'GiB 1' } } } }"],
    },
  },
  {
    description: "a mod's `keeper` on a skill that a package's cron limits",
    given: {
      role: [
        'triggs:',
        '  cron:',
        '    - source: rhx get cron://PT1H --output echo',
        '      invoke: rhx a',
        "      budget: { iron: { ram: { size: 'MiB 1' } } }",
      ],
      mod: ['skills:', '  a:', KEEPER],
      invokesOfKeepers: ['rhx a'],
    },
  },
  {
    description: 'a guard that calls a keeper: it never goes into the box',
    given: {
      role: [
        'triggs:',
        '  hook:',
        '    - source: hook://brain.onTool',
        '      filter: { what: Bash, when: before }',
        '      invoke: rhx a',
        "      budget: { iron: { ram: { size: 'MiB 1' } } }",
      ],
      invokesOfKeepers: ['rhx a'],
    },
  },
];

describe('asRoleMechManifestCoherent', () => {
  CASES_FAULT.forEach((thisCase) =>
    test(`one fault: ${thisCase.description}`, () => {
      const { manifest, ...wanted } = thisCase.expect;
      const read = asCoherent(thisCase.given);
      expect(read.faults).toHaveLength(1);
      expect(read.faults[0]).toMatchObject({ ...wanted, owner: 'here' });
      expect(read.manifest).toEqual(manifest);
    }),
  );

  CASES_SOUND.forEach((thisCase) =>
    test(`sound: ${thisCase.description}`, () => {
      expect(asCoherent(thisCase.given).faults).toEqual([]);
    }),
  );

  test('each fault as its author reads it', () => {
    const words = CASES_FAULT.flatMap((thisCase) =>
      asCoherent(thisCase.given).faults.flatMap((fault) => [
        `${fault.answer} · ${fault.file}:${fault.line} · ${fault.place}\n  ${fault.what}\n  meanwhile: ${fault.binds}`,
      ]),
    );
    expect(words).toHaveLength(CASES_FAULT.length);
    expect(words.join('\n\n')).toMatchSnapshot();
  });

  test("a mod's sum lowers what its package gave a skill, with no fault", () => {
    const { manifest } = asCoherent({
      role: ["skills: { a: { budget: { iron: { ram: { size: 'GiB 2' } } } } }"],
      mod: ["budget: { sum: { iron: { ram: { size: 'GiB 1' } } } }"],
    });
    expect(manifest.skills?.a?.budget).toEqual({
      iron: { ram: { size: 'GiB 1' } },
    });
  });

  test("a keeper by a mod keeps its other keys, and the package's disk key is out", () => {
    const { manifest, disksUnkept } = asCoherent({
      role: [
        "skills: { a: { budget: { time: { wall: PT1S }, iron: { disk: { size: 'GiB 1' } } } } }",
      ],
      mod: ['skills:', '  a:', KEEPER],
    });
    expect(manifest.skills?.a?.budget).toEqual({ time: { wall: 'PT1S' } });
    expect(disksUnkept).toEqual([{ name: 'a', key: 'iron.disk.size' }]);
  });
});
