import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';
import type { RepoMechManifest } from '@src/domain.objects/mech/RepoMechManifest';

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { asRepoMechManifestOfYaml } from './asRepoMechManifestOfYaml';

const FILE = '.agent/budget.mech.yml';
const LAST = 'what it last had, till it is fixed';

const asRead = (lines: string[]) =>
  asRepoMechManifestOfYaml({ text: lines.join('\n'), file: FILE });

/** one sound limit, which has to be read whatever is wrong beside it; the next line is the fourth */
const PEER = [
  'triggs:',
  '  cron:',
  '    - { source: cron://PT1H, budget: { time: { wall: PT9M } } }',
];
const PEER_READ: RepoMechManifest = {
  triggs: {
    cron: [{ source: 'cron://PT1H', budget: { time: { wall: 'PT9M' } } }],
  },
};

/** one trigg that is skipped, or one key of it that is ignored */
const CASES_FAULT: {
  description: string;
  given: string[];
  expect: Pick<MechManifestFault, 'answer' | 'line' | 'place' | 'binds'> & {
    what: string;
    manifest: RepoMechManifest;
  };
}[] = [
  {
    description: 'a ban with no reason',
    given: [
      ...PEER,
      '  hook:',
      '    - { source: hook://brain.onTalk, forbid: {} }',
    ],
    expect: {
      answer: 'skipped',
      line: 5,
      place: 'triggs.hook[hook://brain.onTalk]',
      binds: LAST,
      what: 'its `forbid` has no reason. write one',
      manifest: PEER_READ,
    },
  },
  {
    description: 'both words at once',
    given: [
      ...PEER,
      '  hook:',
      '    - source: hook://brain.onTalk',
      '      budget: { time: { wall: PT1S } }',
      '      forbid: { reason: the lifecycle events do this }',
    ],
    expect: {
      answer: 'skipped',
      line: 7,
      place: 'triggs.hook[hook://brain.onTalk]',
      binds: LAST,
      what: 'it has both `budget` and `forbid`',
      manifest: PEER_READ,
    },
  },
  {
    description: 'neither word',
    given: [...PEER, '  hook:', '    - source: hook://brain.onTalk'],
    expect: {
      answer: 'skipped',
      line: 5,
      place: 'triggs.hook[hook://brain.onTalk]',
      binds: LAST,
      what: 'it says naught of that trigg. give it a `budget`',
      manifest: PEER_READ,
    },
  },
  {
    description: 'an event of the brain that is none',
    given: [
      ...PEER,
      '  hook:',
      '    - { source: hook://brain.onTalks, forbid: { reason: slow } }',
    ],
    expect: {
      answer: 'skipped',
      line: 5,
      place: 'triggs.hook[hook://brain.onTalks]',
      binds: LAST,
      what: "did you mean 'hook://brain.onTalk'?",
      manifest: PEER_READ,
    },
  },
  {
    description: "a cron's address in the list of hooks",
    given: [
      ...PEER,
      '  hook:',
      '    - { source: cron://PT1H, forbid: { reason: slow } }',
    ],
    expect: {
      answer: 'skipped',
      line: 5,
      place: 'triggs.hook[cron://PT1H]',
      binds: LAST,
      what: "'cron://PT1H' is no hook, though it is under `hook`",
      manifest: PEER_READ,
    },
  },
  {
    description: 'a call by hand, which is no trigg',
    given: [
      ...PEER,
      '  hook:',
      '    - { source: call, forbid: { reason: slow } }',
    ],
    expect: {
      answer: 'skipped',
      line: 5,
      place: 'triggs.hook[call]',
      binds: LAST,
      what: "'call' is no hook",
      manifest: PEER_READ,
    },
  },
  {
    description: 'the command of a source, with its flags',
    given: [
      ...PEER,
      '    - { source: rhx get cron://P1D --output echo, forbid: { reason: slow } }',
    ],
    expect: {
      answer: 'skipped',
      line: 4,
      place: 'triggs.cron[rhx get cron://P1D --output echo]',
      binds: LAST,
      what: "is no trigg's address",
      manifest: PEER_READ,
    },
  },
  {
    description: 'one address twice',
    given: [...PEER, '    - { source: cron://PT1H, forbid: { reason: slow } }'],
    expect: {
      answer: 'skipped',
      line: 4,
      place: 'triggs.cron[cron://PT1H]',
      binds: 'the trigg above it',
      what: "'cron://PT1H' has a trigg above this one",
      manifest: PEER_READ,
    },
  },
  {
    description: 'a skill named in a trigg',
    given: [...PEER, '    - { source: cron://P1D, invoke: rhx eco.digest }'],
    expect: {
      answer: 'skipped',
      line: 4,
      place: 'triggs.cron[cron://P1D]',
      binds: LAST,
      what: "`invoke` is no key of a trigg of the repo's file",
      manifest: PEER_READ,
    },
  },
  {
    description: 'a sum in a limit',
    given: [
      'triggs:',
      '  cron:',
      '    - source: cron://PT1H',
      '      budget:',
      '        time: { wall: PT9M }',
      "        sum: { proc: { width: 'TASK 2' } }",
    ],
    expect: {
      answer: 'ignored',
      line: 6,
      place: 'triggs.cron[cron://PT1H].budget.sum',
      binds: 'each other key of it, as written',
      what: 'a limit is over each invocation on a trigg',
      manifest: PEER_READ,
    },
  },
  {
    description: 'a default in a limit, and its maximum in the long form',
    given: [
      'triggs:',
      '  cron:',
      '    - source: cron://PT1H',
      '      budget:',
      '        per:',
      '          maximum: { time: { wall: PT9M } }',
      '          default: { time: { wall: PT1M } }',
    ],
    expect: {
      answer: 'ignored',
      line: 7,
      place: 'triggs.cron[cron://PT1H].budget.per.default',
      binds: 'each other key of it, as written',
      what: 'a limit fills in naught',
      manifest: PEER_READ,
    },
  },
  {
    description: 'a width in a limit',
    given: [
      'triggs:',
      '  cron:',
      '    - source: cron://PT1H',
      '      budget:',
      '        time: { wall: PT9M }',
      "        proc: { width: 'TASK 2' }",
    ],
    expect: {
      answer: 'ignored',
      line: 6,
      place: 'triggs.cron[cron://PT1H].budget.proc.width',
      binds: 'no maximum of it, from here',
      what: "it counts a skill's invocations on one trigg",
      manifest: PEER_READ,
    },
  },
  {
    description: "a role's header",
    given: [...PEER, 'skills: { eco.burn: {} }'],
    expect: {
      answer: 'skipped',
      line: 4,
      place: 'skills',
      binds: LAST,
      what: '`skills` is no key of this file',
      manifest: PEER_READ,
    },
  },
];

describe('asRepoMechManifestOfYaml', () => {
  test('every part a repo may write, whole, with no fault', () => {
    const { manifest, faults } = asRead([
      readFileSync(
        join(__dirname, '../../../.test/assets/mech/repo.budget.mech.yml'),
        'utf-8',
      ),
    ]);
    expect(faults).toEqual([]);
    expect(manifest.triggs).toEqual({
      hook: [
        {
          source: 'hook://brain.onTool',
          budget: { time: { wall: 'PT2S' }, reason: 'the brain waits on it' },
        },
        {
          source: 'hook://brain.onTalk',
          forbid: { reason: 'the lifecycle events do this' },
        },
      ],
    });
    expect(manifest.budget?.sum?.proc).toEqual({ width: 'TASK 24' });
    expect(manifest.budget?.per?.maximum?.time?.wall).toEqual('PT90M');
  });

  test('an empty file says naught', () => {
    expect(asRead([''])).toEqual({ manifest: {}, places: {}, faults: [] });
  });

  test("each value's place, a limit's among them, as its author wrote it", () => {
    const { places } = asRead([
      'budget:',
      '  time: { wall: PT9M }',
      '  sum:',
      "    iron: { ram: { size: 'GiB 4' } }",
      ...PEER,
    ]);
    expect(
      Object.entries(places).flatMap(([path, at]) => [
        `${path} = ${at.place}, line ${at.line}`,
      ]),
    ).toEqual([
      'budget.sum.iron.ram.size = budget.sum.iron.ram.size, line 4',
      'budget.per.maximum.time.wall = budget.time.wall, line 2',
      'triggs.cron[cron://PT1H].budget.per.maximum.time.wall = triggs.cron[cron://PT1H].budget.time.wall, line 7',
    ]);
  });

  test('a file cut short: one fault, and naught of it read', () => {
    const { manifest, faults } = asRead(['budget: { sum: { iron: ']);
    expect(manifest).toEqual({});
    expect(faults).toHaveLength(1);
    expect(faults[0]).toMatchObject({
      answer: 'unread',
      file: FILE,
      line: 1,
      binds: LAST,
      owner: 'here',
    });
  });

  CASES_FAULT.forEach((thisCase) =>
    test(`one fault, and the rest read: ${thisCase.description}`, () => {
      const { answer, line, place, binds, what } = thisCase.expect;
      const { manifest, faults } = asRead(thisCase.given);
      expect(faults).toHaveLength(1);
      expect(faults[0]).toMatchObject({ answer, line, place, binds });
      expect(faults[0]).toMatchObject({ file: FILE, owner: 'here' });
      expect(faults[0]?.what).toContain(what);
      expect(manifest).toEqual(thisCase.expect.manifest);
    }),
  );

  test('each fault as its author reads it', () => {
    const words = CASES_FAULT.flatMap((thisCase) =>
      asRead(thisCase.given).faults.flatMap((fault) => [
        `${fault.answer} · line ${fault.line} · ${fault.place}\n  ${fault.what}`,
      ]),
    );
    expect(words).toHaveLength(CASES_FAULT.length);
    expect(words.join('\n\n')).toMatchSnapshot();
  });
});
