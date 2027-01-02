import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';
import type { RoleMechManifest } from '@src/domain.objects/mech/RoleMechManifest';

import { asRoleMechManifestOfYaml } from './asRoleMechManifestOfYaml';

const FILE = '.agent/repo=.this/role=any/mech.yml';

const asRead = (lines: string[]) =>
  asRoleMechManifestOfYaml({
    text: lines.join('\n'),
    file: FILE,
    owner: 'here',
    by: 'role',
  });

/** what binds, by the kind of fault. where a last version decides, the parser can't know it, and says naught */
const LAST = null;
const PEERS = 'each other key of it, as written';
const REPOS = "the repo's own, where .agent/budget.mech.yml has one";

/** one sound trigg, which has to be read whatever is wrong beside it */
const PEER = [
  '  cron:',
  '    - source: rhx get cron://P1D --output echo',
  '      invoke: rhx eco.digest',
];
const PEER_ENTRY = {
  source: 'rhx get cron://P1D --output echo',
  invoke: 'rhx eco.digest',
};
const PEER_READ: RoleMechManifest = { triggs: { cron: [PEER_ENTRY] } };

/** a hook with one part that differs, below that sound trigg; its first line is the sixth */
const asHookWith = (parts: {
  source?: string;
  filter?: string[];
  invoke?: string;
  more?: string[];
}): string[] => [
  'triggs:',
  ...PEER,
  '  hook:',
  `    - source: ${parts.source ?? 'hook://brain.onTool'}`,
  ...(parts.filter ?? ['      filter: null']),
  `      invoke: ${parts.invoke ?? 'rhx eco.lint'}`,
  ...(parts.more ?? []),
];

const CASES_READ: {
  description: string;
  given: string[];
  expect: RoleMechManifest;
}[] = [
  { description: 'an empty file', given: [''], expect: {} },
  {
    description: 'comments alone',
    given: ['# to be priced', '# by friday'],
    expect: {},
  },
  {
    description: 'each header, with naught under it yet',
    given: ['budget:', 'skills:', 'triggs:'],
    expect: {},
  },
  {
    description: 'a skill with naught under it yet',
    given: ['skills:', '  eco.burn:'],
    expect: { skills: { 'eco.burn': {} } },
  },
  {
    description: "a budget's keys bare: they are the maximum",
    given: ['budget:', '  time:', '    wall: PT2M'],
    expect: { budget: { per: { maximum: { time: { wall: 'PT2M' } } } } },
  },
  {
    description: 'the same keys under `per.maximum`: one manifest',
    given: ['budget:', '  per:', '    maximum: { time: { wall: PT2M } }'],
    expect: { budget: { per: { maximum: { time: { wall: 'PT2M' } } } } },
  },
  {
    description: 'a disk size of zero: a skill that may write naught',
    given: [
      'skills:',
      "  lint: { budget: { iron: { disk: { size: 'B 0' } } } }",
    ],
    expect: {
      skills: { lint: { budget: { iron: { disk: { size: 'B 0' } } } } },
    },
  },
  {
    description: 'an anchor, and the budget it stands for elsewhere',
    given: [
      'skills:',
      '  one: { budget: &small { time: { wall: PT5S } } }',
      '  two: { budget: *small }',
    ],
    expect: {
      skills: {
        one: { budget: { time: { wall: 'PT5S' } } },
        two: { budget: { time: { wall: 'PT5S' } } },
      },
    },
  },
  {
    description: 'a hook that is a plain command, by its address',
    given: [
      'skills:',
      '  shell://repo=ehmpathy/role=mechanic/file=inits/check.sh:',
      '    budget: { time: { wall: PT1S } }',
    ],
    expect: {
      skills: {
        'shell://repo=ehmpathy/role=mechanic/file=inits/check.sh': {
          budget: { time: { wall: 'PT1S' } },
        },
      },
    },
  },
  {
    description: 'a `kind` that says what its list says',
    given: ['triggs:', ...PEER, '      kind: cron'],
    expect: PEER_READ,
  },
  {
    description: 'a hook for every tool, both sides of its call',
    given: [
      'triggs:',
      '  hook:',
      '    - source: hook://brain.onTool',
      "      filter: { what: '*' }",
      '      invoke: rhx eco.lint',
    ],
    expect: {
      triggs: {
        hook: [
          {
            source: 'hook://brain.onTool',
            filter: { what: '*', when: null },
            invoke: 'rhx eco.lint',
          },
        ],
      },
    },
  },
  {
    description: 'two triggs that differ in `--limit` alone',
    given: [
      'triggs:',
      '  sock:',
      '    - source: rhx get sock://github.events --output echo',
      '      filter: null',
      '      invoke: rhx eco.digest',
      '    - source: rhx get sock://github.events --output echo --limit 10',
      '      filter: null',
      '      invoke: rhx eco.digest',
    ],
    expect: {
      triggs: {
        sock: [
          {
            source: 'rhx get sock://github.events --output echo',
            filter: null,
            invoke: 'rhx eco.digest',
          },
          {
            source: 'rhx get sock://github.events --output echo --limit 10',
            filter: null,
            invoke: 'rhx eco.digest',
          },
        ],
      },
    },
  },
];

/** a file that can't be read at all */
const CASES_UNREAD: {
  description: string;
  given: string[];
  expect: { line: number; what: string };
}[] = [
  {
    description: 'a key said twice',
    given: ['skills:', '  eco.burn: {}', '  eco.burn: {}'],
    expect: { line: 3, what: '`eco.burn` is there twice in one group' },
  },
  {
    description: 'a tab',
    given: ['skills:', '\teco.burn: {}'],
    expect: { line: 2, what: 'it starts with a tab' },
  },
  {
    description: 'no space after the colon',
    given: ['skills:', '  eco.burn:{}', '  eco.lint: {}'],
    expect: { line: 2, what: 'it has no space after the colon' },
  },
  {
    description: 'the conflict lines of a merge',
    given: [
      'skills:',
      '<<<<<<< HEAD',
      '  eco.burn: {}',
      '=======',
      '>>>>>>> b',
    ],
    expect: { line: 2, what: 'it has the conflict lines of a merge' },
  },
  {
    description: 'a quote left open',
    given: ['skills:', "  eco.burn: { budget: { reason: 'it's slow' } }"],
    expect: { line: 2, what: 'it has invalid yaml. mend the line' },
  },
  {
    description: 'text, and no yaml of ours',
    given: ['to be written'],
    expect: {
      line: 1,
      what: 'it is "to be written", where a group of keys goes',
    },
  },
  {
    description: 'a list at the top',
    given: ['- skills'],
    expect: { line: 1, what: 'it is a list, where a group of keys goes' },
  },
  {
    description: 'an alias of naught',
    given: ['skills:', '  one: { budget: *small }'],
    expect: { line: 2, what: '`*small` stands for no anchor above it' },
  },
];

/** one fault each: what it says, a part of its fix, and what stays read beside it */
type FaultExpected = Pick<
  MechManifestFault,
  'answer' | 'line' | 'place' | 'binds'
> & { what: string; fit: string; manifest: RoleMechManifest };
const CASES_OF_BUDGETS: {
  description: string;
  given: string[];
  expect: FaultExpected;
}[] = [
  {
    description: "no duration, with the role's default to go by",
    given: [
      'budget:',
      '  per: { default: { time: { cpu: PT15S } } }',
      'skills:',
      '  eco.burn:',
      '    budget:',
      '      time:',
      '        cpu: fast',
      '        wall: PT9S',
    ],
    expect: {
      answer: 'ignored',
      line: 7,
      place: 'skills.eco.burn.budget.time.cpu',
      binds: "budget.per.default.time.cpu = 'PT15S' (the role's own)",
      what: '"fast" is no duration',
      fit: "write one as 'PT15S'",
      manifest: {
        budget: { per: { default: { time: { cpu: 'PT15S' } } } },
        skills: { 'eco.burn': { budget: { time: { wall: 'PT9S' } } } },
      },
    },
  },
  {
    description: "no unit, with the role's maximum alone",
    given: [
      "budget: { iron: { ram: { size: 'GiB 2' } } }",
      'skills:',
      '  eco.burn: { budget: { iron: { ram: { size: 512 } } } }',
    ],
    expect: {
      answer: 'ignored',
      line: 3,
      place: 'skills.eco.burn.budget.iron.ram.size',
      binds:
        "budget.per.maximum.iron.ram.size = 'GiB 2' (the role's own), or the repo's default, where it has one",
      what: '512 is no amount of B: it has no unit',
      fit: "write 'MiB 512'",
      manifest: {
        budget: { per: { maximum: { iron: { ram: { size: 'GiB 2' } } } } },
        skills: { 'eco.burn': {} },
      },
    },
  },
  {
    description: 'a unit of another family, with no layer of the role',
    given: ["skills: { eco.burn: { budget: { proc: { depth: 'MiB 4' } } } }"],
    expect: {
      answer: 'ignored',
      line: 1,
      place: 'skills.eco.burn.budget.proc.depth',
      binds: REPOS,
      what: 'its unit is not TASK',
      fit: "write 'TASK 4'",
      manifest: { skills: { 'eco.burn': {} } },
    },
  },
  {
    description: 'ram of zero, which only a disk size may be',
    given: [
      "skills: { eco.burn: { budget: { iron: { ram: { size: 'B 0' } } } } }",
    ],
    expect: {
      answer: 'ignored',
      line: 1,
      place: 'skills.eco.burn.budget.iron.ram.size',
      binds: REPOS,
      what: "'B 0' is naught at all",
      fit: "write it as 'MiB 256'",
      manifest: { skills: { 'eco.burn': {} } },
    },
  },
  {
    description: 'a wall of zero',
    given: ['skills: { eco.burn: { budget: { time: { wall: PT0S } } } }'],
    expect: {
      answer: 'ignored',
      line: 1,
      place: 'skills.eco.burn.budget.time.wall',
      binds: REPOS,
      what: '"PT0S" is no time at all',
      fit: "write one above zero, as 'PT15S'",
      manifest: { skills: { 'eco.burn': {} } },
    },
  },
  {
    description: 'a disk size with a typo: no other layer gives one',
    given: [
      'skills: { eco.burn: { budget: { iron: { disk: { size: 5gb } } } } }',
    ],
    expect: {
      answer: 'ignored',
      line: 1,
      place: 'skills.eco.burn.budget.iron.disk.size',
      binds: 'no limit of it',
      what: '"5gb" is no amount of B',
      fit: "write 'GiB 5'",
      manifest: { skills: { 'eco.burn': {} } },
    },
  },
  {
    description: 'a key that no kernel control exists for',
    given: ["budget: { iron: { cpu: { size: 'CORE 2' } } }"],
    expect: {
      answer: 'ignored',
      line: 1,
      place: 'budget.iron.cpu.size',
      binds: PEERS,
      what: '`size` is no key of `iron.cpu`',
      fit: 'it takes `rate`',
      manifest: {},
    },
  },
  {
    description: 'a key as a report has it, with a dot',
    given: ["budget: { iron: { ram.size: 'MiB 64' } }"],
    expect: {
      answer: 'ignored',
      line: 1,
      place: 'budget.iron.ram.size',
      binds: PEERS,
      what: '`ram.size` is no key of `iron`',
      fit: 'write it as `ram: { size: … }`',
      manifest: {},
    },
  },
  {
    description: 'a group that is a value',
    given: ['budget:', '  time: PT5M'],
    expect: {
      answer: 'ignored',
      line: 2,
      place: 'budget.time',
      binds: PEERS,
      what: 'it is "PT5M", where a group of keys goes',
      fit: '`wall`, `cpu`',
      manifest: {},
    },
  },
  {
    description: 'a reason that is a list',
    given: ['budget: { reason: [a], time: { wall: PT5M } }'],
    expect: {
      answer: 'ignored',
      line: 1,
      place: 'budget.reason',
      binds: 'each value beside it, with no reason shown',
      what: 'it is a list, where a sentence goes',
      fit: 'the measured figure',
      manifest: { budget: { per: { maximum: { time: { wall: 'PT5M' } } } } },
    },
  },
  {
    description: 'a time under a sum',
    given: ['budget:', '  sum:', '    time:', '      wall: PT5M'],
    expect: {
      answer: 'ignored',
      line: 4,
      place: 'budget.sum.time.wall',
      binds: 'no sum of it, from here',
      what: 'a sum is what runs at one moment, and time has none',
      fit: 'write it with no `sum` in front',
      manifest: {},
    },
  },
  {
    description: 'a disk key under the default',
    given: [
      "budget: { per: { default: { iron: { disk: { size: 'GiB 1' } } } } }",
    ],
    expect: {
      answer: 'ignored',
      line: 1,
      place: 'budget.per.default.iron.disk.size',
      binds: 'no default of it, from here',
      what: 'it would fence each skill here that has none',
      fit: 'write it on the skill that fills the disk',
      manifest: {},
    },
  },
  {
    description: 'a layer that is none',
    given: ['budget:', '  per:', '    defaults: { time: { wall: PT1M } }'],
    expect: {
      answer: 'ignored',
      line: 3,
      place: 'budget.per.defaults',
      binds: PEERS,
      what: '`defaults` is no key of `per`',
      fit: 'did you mean `default`?',
      manifest: {},
    },
  },
  {
    description: 'one key both ways, the bare one lower',
    given: [
      'budget:',
      '  time: { wall: PT60M }',
      '  per:',
      '    maximum:',
      '      time:',
      '        wall: PT90M',
    ],
    expect: {
      answer: 'lowered',
      line: 6,
      place: 'budget.per.maximum.time.wall',
      binds: "budget.time.wall = 'PT60M'",
      what: "it is said twice: 'PT90M' here, and 'PT60M' at `budget.time.wall`",
      fit: 'write it once',
      manifest: { budget: { per: { maximum: { time: { wall: 'PT60M' } } } } },
    },
  },
  {
    description: 'one key both ways, in units that differ, the bare one higher',
    given: [
      'budget:',
      "  iron: { ram: { size: 'GiB 1' } }",
      "  per: { maximum: { iron: { ram: { size: 'MiB 512' } } } }",
    ],
    expect: {
      answer: 'lowered',
      line: 2,
      place: 'budget.iron.ram.size',
      binds: "budget.per.maximum.iron.ram.size = 'MiB 512'",
      what: "'GiB 1' here",
      fit: 'write it once',
      manifest: {
        budget: { per: { maximum: { iron: { ram: { size: 'MiB 512' } } } } },
      },
    },
  },
  {
    description: "a value of a trigg: its skill's own binds, and it stays",
    given: [
      'skills: { eco.digest: { budget: { time: { wall: PT9M } } } }',
      'triggs:',
      ...PEER,
      '      budget: { time: { wall: long } }',
    ],
    expect: {
      answer: 'ignored',
      line: 6,
      place: 'triggs.cron[cron://P1D · rhx eco.digest].budget.time.wall',
      binds: "skills.eco.digest.budget.time.wall = 'PT9M'",
      what: '"long" is no duration',
      fit: "write one as 'PT15S'",
      manifest: {
        skills: { 'eco.digest': { budget: { time: { wall: 'PT9M' } } } },
        ...PEER_READ,
      },
    },
  },
  {
    description: "a width on a trigg: it is the skill's",
    given: ['triggs:', ...PEER, "      budget: { proc: { width: 'TASK 2' } }"],
    expect: {
      answer: 'ignored',
      line: 5,
      place: 'triggs.cron[cron://P1D · rhx eco.digest].budget.proc.width',
      binds: REPOS,
      what: "it is the skill's",
      fit: 'write it at `skills.eco.digest.budget`',
      manifest: PEER_READ,
    },
  },
];
const CASES_OF_NAMES: typeof CASES_OF_BUDGETS = [
  {
    description: 'a keeper with no reason, and its budget beside it',
    given: [
      'skills:',
      '  use.testdb:',
      '    keeper:',
      '    budget: { time: { wall: PT2M } }',
    ],
    expect: {
      answer: 'ignored',
      line: 3,
      place: 'skills.use.testdb.keeper',
      binds: LAST,
      what: 'it has no reason',
      fit: '`keeper: { reason:',
      manifest: {
        skills: { 'use.testdb': { budget: { time: { wall: 'PT2M' } } } },
      },
    },
  },
  {
    description: 'a keeper that is a yes',
    given: ['skills: { use.testdb: { keeper: true } }'],
    expect: {
      answer: 'ignored',
      line: 1,
      place: 'skills.use.testdb.keeper',
      binds: LAST,
      what: 'it has no reason',
      fit: '`keeper: { reason:',
      manifest: { skills: { 'use.testdb': {} } },
    },
  },
  {
    description: 'a word of a skill that is none',
    given: ['skills:', '  eco.burn:', '    budgets: { time: { wall: PT2M } }'],
    expect: {
      answer: 'ignored',
      line: 3,
      place: 'skills.eco.burn.budgets',
      binds: PEERS,
      what: '`budgets` is no key of a skill',
      fit: 'did you mean `budget`?',
      manifest: { skills: { 'eco.burn': {} } },
    },
  },
  {
    description: 'a skill by its whole address',
    given: ['skills:', '  skill://repo=.this/role=any/skill=eco.burn: {}'],
    expect: {
      answer: 'skipped',
      line: 2,
      place: 'skills.skill://repo=.this/role=any/skill=eco.burn',
      binds: LAST,
      what: 'a skill goes by its name there',
      fit: 'write `eco.burn:`',
      manifest: {},
    },
  },
  {
    description: 'an address that is none',
    given: ['skills:', '  shell://check.sh: {}'],
    expect: {
      answer: 'skipped',
      line: 2,
      place: 'skills.shell://check.sh',
      binds: LAST,
      what: "'shell://check.sh' is no address",
      fit: '`rhx roles mech cost` prints',
      manifest: {},
    },
  },
  {
    description: 'the skills as a list',
    given: ['skills:', '  - eco.burn'],
    expect: {
      answer: 'skipped',
      line: 2,
      place: 'skills',
      binds: LAST,
      what: 'it is a list, where a group of keys goes',
      fit: 'each skill by its name',
      manifest: {},
    },
  },
  {
    description: '🔴 a mistyped header, under which a guard may be',
    given: ['trigs:', '  hook: []', 'skills: { eco.burn: {} }'],
    expect: {
      answer: 'skipped',
      line: 1,
      place: 'trigs',
      binds: LAST,
      what: '`trigs` is no key of this file',
      fit: 'did you mean `triggs`?',
      manifest: { skills: { 'eco.burn': {} } },
    },
  },
  {
    description: 'a kind that is none',
    given: ['triggs:', ...PEER, '  hooks: []'],
    expect: {
      answer: 'skipped',
      line: 5,
      place: 'triggs.hooks',
      binds: LAST,
      what: '`hooks` is no key of `triggs`',
      fit: 'did you mean `hook`?',
      manifest: PEER_READ,
    },
  },
  {
    description: 'a kind with one trigg, and no list',
    given: ['triggs:', ...PEER, '  hook:', '    source: hook://brain.onStop'],
    expect: {
      answer: 'skipped',
      line: 5,
      place: 'triggs.hook',
      binds: LAST,
      what: 'it is a group of keys, where a list goes',
      fit: 'start each trigg with `- source:`',
      manifest: PEER_READ,
    },
  },
];
const PLACE_HOOK = 'triggs.hook[hook://brain.onTool · rhx eco.lint]';
const CASES_OF_TRIGGS: typeof CASES_OF_BUDGETS = [
  {
    description: 'a key outside the five',
    given: asHookWith({ more: ['      batch: true'] }),
    expect: {
      answer: 'skipped',
      line: 9,
      place: PLACE_HOOK,
      binds: LAST,
      what: '`batch` is no key of a trigg',
      fit: 'it takes `kind`, `source`, `filter`, `invoke`, `budget`',
      manifest: PEER_READ,
    },
  },
  {
    description: 'no filter on a hook of a tool',
    given: asHookWith({ filter: [] }),
    expect: {
      answer: 'skipped',
      line: 6,
      place: PLACE_HOOK,
      binds: LAST,
      what: 'it has no `filter`',
      fit: '`filter: null` for every event, or pick some',
      manifest: PEER_READ,
    },
  },
  {
    description: 'a filter on a hook with no kinds of event',
    given: asHookWith({
      source: 'hook://brain.onStop',
      filter: ['      filter: { what: Bash }'],
    }),
    expect: {
      answer: 'skipped',
      line: 7,
      place: 'triggs.hook[hook://brain.onStop · rhx eco.lint]',
      binds: LAST,
      what: "'hook://brain.onStop' has no kinds of event to pick from",
      fit: 'write `filter: null`',
      manifest: PEER_READ,
    },
  },
  {
    description: 'a side of a call, where there is no call',
    given: asHookWith({
      source: 'hook://brain.onBoot',
      filter: ['      filter: { what: startup, when: after }'],
    }),
    expect: {
      answer: 'skipped',
      line: 7,
      place: 'triggs.hook[hook://brain.onBoot · rhx eco.lint]',
      binds: LAST,
      what: "`when` is no key of the `filter` of 'hook://brain.onBoot'",
      fit: 'it takes `what`',
      manifest: PEER_READ,
    },
  },
  {
    description: 'a pattern that will not compile',
    given: asHookWith({ filter: ["      filter: { what: 'Write|(Edit' }"] }),
    expect: {
      answer: 'skipped',
      line: 7,
      place: PLACE_HOOK,
      binds: LAST,
      what: "its pattern 'Write|(Edit' won't compile",
      fit: "write it as 'Write|Edit'",
      manifest: PEER_READ,
    },
  },
  {
    description: 'a pattern that bash reads otherwise',
    given: asHookWith({ filter: ["      filter: { what: 'mcp__\\w+' }"] }),
    expect: {
      answer: 'skipped',
      line: 7,
      place: PLACE_HOOK,
      binds: LAST,
      what: 'has syntax that bash and a brain read apart',
      fit: "write a list, as 'Write|Edit'",
      manifest: PEER_READ,
    },
  },
  {
    description: 'a side that is none',
    given: asHookWith({ filter: ['      filter: { what: Bash, when: amid }'] }),
    expect: {
      answer: 'skipped',
      line: 7,
      place: PLACE_HOOK,
      binds: LAST,
      what: 'its `when` is "amid"',
      fit: '`before`, `after`, or left out, which is each side of its call',
      manifest: PEER_READ,
    },
  },
  {
    description: 'a boot that is none, so it would never run',
    given: asHookWith({
      source: 'hook://brain.onBoot',
      filter: ['      filter: { what: startup }'],
    }),
    expect: {
      answer: 'skipped',
      line: 7,
      place: 'triggs.hook[hook://brain.onBoot · rhx eco.lint]',
      binds: LAST,
      what: "its pattern 'startup' names no boot",
      fit: 'a boot is `SessionStart`, `PreCompact`, `PostCompact`',
      manifest: PEER_READ,
    },
  },
  {
    description: 'an event of the brain that is none',
    given: asHookWith({ source: 'hook://brain.onTools' }),
    expect: {
      answer: 'skipped',
      line: 6,
      place: 'triggs.hook[hook://brain.onTools · rhx eco.lint]',
      binds: LAST,
      what: "'hook://brain.onTools' is no event of the brain",
      fit: "did you mean 'hook://brain.onTool'?",
      manifest: PEER_READ,
    },
  },
  {
    description: 'an invoke that is more than one call',
    given: asHookWith({ invoke: 'rhx eco.lint | tail -5' }),
    expect: {
      answer: 'skipped',
      line: 8,
      place: 'triggs.hook[hook://brain.onTool · rhx eco.lint | tail -5]',
      binds: LAST,
      what: '`invoke` is one `rhx` call of a skill, as `rhx git.repo.bundle`, and it has a pipe',
      fit: 'what is more than that goes in the skill',
      manifest: PEER_READ,
    },
  },
  {
    description: 'a `kind` that is not its list',
    given: asHookWith({ more: ['      kind: cron'] }),
    expect: {
      answer: 'skipped',
      line: 9,
      place: PLACE_HOOK,
      binds: LAST,
      what: 'its `kind` is "cron", and it is in the list of `hook`',
      fit: 'take the key out',
      manifest: PEER_READ,
    },
  },
  {
    description: 'a filter on a cron',
    given: ['triggs:', ...PEER, '      filter: null'],
    expect: {
      answer: 'skipped',
      line: 5,
      place: 'triggs.cron[cron://P1D · rhx eco.digest]',
      binds: LAST,
      what: 'a cron has no `filter`, since each tick is alike',
      fit: 'take it out',
      manifest: {},
    },
  },
  {
    description: 'no source and no invoke',
    given: ['triggs:', '  cron:', '    - budget: { time: { wall: PT1M } }'],
    expect: {
      answer: 'skipped',
      line: 3,
      place: 'triggs.cron[no source · no invoke]',
      binds: LAST,
      what: 'it has no `source`',
      fit: '. and it has no `invoke`',
      manifest: {},
    },
  },
  {
    description: 'a trigg that is text',
    given: ['triggs:', '  cron:', '    - rhx eco.digest'],
    expect: {
      answer: 'skipped',
      line: 3,
      place: 'triggs.cron[no source · no invoke]',
      binds: LAST,
      what: 'it is "rhx eco.digest", where a group of keys goes',
      fit: '`source`, `invoke`',
      manifest: {},
    },
  },
  {
    description: 'two triggs alike in source and invoke',
    given: ['triggs:', ...PEER, ...PEER.slice(1)],
    expect: {
      answer: 'skipped',
      line: 5,
      place: 'triggs.cron[cron://P1D · rhx eco.digest]',
      binds: 'the trigg above it',
      what: 'a trigg above it has the same `source` and `invoke`',
      fit: 'take this one out',
      manifest: PEER_READ,
    },
  },
];
const CASES_FAULT = [
  ...CASES_OF_BUDGETS,
  ...CASES_OF_NAMES,
  ...CASES_OF_TRIGGS,
];

describe('asRoleMechManifestOfYaml', () => {
  CASES_READ.forEach((thisCase) =>
    test(`read: ${thisCase.description}`, () => {
      const { manifest, faults } = asRead(thisCase.given);
      expect(faults).toEqual([]);
      expect(manifest).toEqual(thisCase.expect);
    }),
  );

  test('where each word was written, for a fault that shows only beside another file', () => {
    const { places } = asRead([
      'budget:',
      '  time: { wall: PT9M }',
      '  per: { maximum: { time: { wall: PT5M } } }',
      'skills:',
      '  a:',
      "    keeper: { reason: 'it is up' }",
      '    budget:',
      "      iron: { ram: { size: 'MiB 64' } }",
      'triggs:',
      ...PEER,
      '      budget: { time: { cpu: PT1S } }',
    ]);
    expect(
      Object.entries(places).flatMap(([path, at]) => [
        `${path} = ${at.place}, line ${at.line}`,
      ]),
    ).toEqual([
      'budget.per.maximum.time.wall = budget.per.maximum.time.wall, line 3',
      'skills.a = skills.a, line 5',
      'skills.a.keeper = skills.a.keeper, line 6',
      'skills.a.budget.iron.ram.size = skills.a.budget.iron.ram.size, line 8',
      'triggs.cron[cron://P1D · rhx eco.digest] = triggs.cron[cron://P1D · rhx eco.digest], line 11',
      'triggs.cron[cron://P1D · rhx eco.digest].budget.time.cpu = triggs.cron[cron://P1D · rhx eco.digest].budget.time.cpu, line 13',
    ]);
    expect(places['skills.a']).toMatchObject({ file: FILE, owner: 'here' });
  });

  CASES_UNREAD.forEach((thisCase) =>
    test(`unread: ${thisCase.description}`, () => {
      const { manifest, faults } = asRead(thisCase.given);
      expect(manifest).toEqual({});
      expect(faults).toHaveLength(1);
      expect(faults[0]).toMatchObject({
        answer: 'unread',
        file: FILE,
        line: thisCase.expect.line,
        place: '',
        binds: LAST,
        owner: 'here',
      });
      expect(faults[0]?.what).toContain(thisCase.expect.what);
    }),
  );

  CASES_FAULT.forEach((thisCase) =>
    test(`one fault, and the rest read: ${thisCase.description}`, () => {
      const { answer, line, place, binds, what, fit } = thisCase.expect;
      const { manifest, faults } = asRead(thisCase.given);
      expect(faults).toHaveLength(1);
      expect(faults[0]).toMatchObject({
        answer,
        file: FILE,
        line,
        place,
        binds,
        owner: 'here',
      });
      expect(faults[0]?.what).toContain(what);
      expect(faults[0]?.what).toContain(fit);
      expect(manifest).toEqual(thisCase.expect.manifest);
    }),
  );

  test('each fault as its author reads it', () => {
    const words = [...CASES_UNREAD, ...CASES_FAULT].flatMap((thisCase) =>
      asRead(thisCase.given).faults.flatMap((fault) => [
        `${[fault.answer, `line ${fault.line}`, ...(fault.place ? [fault.place] : [])].join(' · ')}\n  ${fault.what}\n  meanwhile: ${fault.binds ?? 'as its last version decides'}`,
      ]),
    );
    expect(words).toHaveLength(CASES_UNREAD.length + CASES_FAULT.length);
    expect(words.join('\n\n')).toMatchSnapshot();
  });

  // `jitter` is near `filter` by chance: a key of a later rhachet is never told as a typo alone
  ['jitter: PT5M', 'priority: 5'].forEach((line) =>
    test(`a key no one here knows, in a file that rhachet wrote: that version is named, for \`${line}\``, () => {
      const { faults } = asRead([
        "# generated by rhachet@9.4.0, from the role's build. change it there",
        'triggs:',
        ...PEER,
        `      ${line}`,
      ]);
      expect(faults).toHaveLength(1);
      expect(faults[0]?.answer).toEqual('skipped');
      expect(faults[0]?.what).toContain('rhachet 9.4.0 wrote this file');
      expect(faults[0]?.what).toContain('`rhx upgrade`');
      expect(faults[0]?.what).toMatchSnapshot();
    }),
  );

  test('a typo in a file that rhachet wrote: the name it is near, then that version', () => {
    const { faults } = asRead([
      "# generated by rhachet@9.4.0, from the role's build. change it there",
      'skills: { a: { budget: { tmie: { wall: PT5S } } } }',
    ]);
    expect(faults).toHaveLength(1);
    expect(faults[0]?.what).toContain('did you mean `time`?');
    expect(faults[0]?.what).toContain('rhachet 9.4.0 wrote this file');
    expect(faults[0]?.what).toMatchSnapshot();
  });

  test('faults come in the order of the file, each with whose it is to fix', () => {
    const { faults } = asRoleMechManifestOfYaml({
      text: [
        'triggs: { hooks: [] }',
        'skills: { a: { budget: { time: { wall: 5 } } } }',
        'budget: { time: { cpu: 5 } }',
      ].join('\n'),
      file: FILE,
      owner: 'package',
      by: 'role',
    });
    expect(faults.flatMap((one) => [`${one.line} ${one.owner}`])).toEqual([
      '1 package',
      '2 package',
      '3 package',
    ]);
  });
});
