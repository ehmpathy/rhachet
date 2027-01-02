import { given, then, useBeforeAll, when } from 'test-fns';

import {
  genSampleRepoWithMechs,
  type SAMPLE_MECH_FILES,
} from '@src/.test/assets/genSampleRepoWithMechs';
import { getAllMechsOfRepo } from '@src/domain.operations/mech/budget/getAllMechsOfRepo';

import {
  asMechChoicesOfRepo,
  type MechChoicesOfRepo,
} from './asMechChoicesOfRepo';

const NONE: MechChoicesOfRepo = {
  ...{ packages: 'unreached', bans: [], unbudgeted: [], cpuPastReach: [] },
};
const ANY = { repo: '.this', role: 'any' };
const asBudget = (cpu: string): string[] => [
  'skills:',
  '  say.hello:',
  `    budget: { time: { wall: PT90S${cpu} }, iron: { cpu: { rate: CORE 2 } } }`,
];

const CASES: {
  description: string;
  files: Partial<Record<keyof typeof SAMPLE_MECH_FILES, string[]>>;
  expect: MechChoicesOfRepo;
}[] = [
  { description: 'no budget anywhere: naught', files: {}, expect: NONE },
  {
    description: 'one skill has a budget: its peer is named, no package’s is',
    files: { own: asBudget('') },
    expect: { ...NONE, unbudgeted: [{ role: ANY, skills: ['use.testdb'] }] },
  },
  {
    description: 'a budget over all reaches each skill',
    files: {
      repo: ['budget:', '  per:', '    maximum: { time: { wall: PT5M } }'],
    },
    expect: { ...NONE, packages: 'reached' },
  },
  {
    description:
      'more cpu time than its wall and cores allow; as much is no slip',
    files: {
      own: [
        ...asBudget(', cpu: PT4M'),
        '  use.testdb:',
        '    budget: { time: { wall: PT90S, cpu: PT3M }, iron: { cpu: { rate: CORE 2 } } }',
      ],
    },
    expect: {
      ...NONE,
      cpuPastReach: [
        {
          skill: 'skill://repo=.this/role=any/skill=say.hello',
          trigg: '*',
          cpu: '4m',
          most: '3m',
        },
      ],
    },
  },
  {
    description:
      'a cron that the repo forbids, and a hook, which the hook sync tells of',
    files: {
      own: [
        'triggs:',
        '  hook:',
        '    - source: hook://brain.onStop',
        '      filter: null',
        '      invoke: rhx say.hello',
        '  cron:',
        '    - source: rhx get cron://PT1H --output echo',
        '      invoke: rhx say.hello',
      ],
      repo: [
        'triggs:',
        '  hook:',
        '    - source: hook://brain.onStop',
        '      forbid: { reason: no stops }',
        '  cron:',
        '    - source: cron://PT1H',
        '      forbid: { reason: on battery }',
        '    - source: cron://PT3H',
        '      forbid: { reason: left none out }',
      ],
    },
    expect: {
      ...NONE,
      bans: [
        {
          trigg: 'cron://PT1H',
          reason: 'on battery',
          invokes: ['rhx say.hello'],
        },
      ],
    },
  },
];

describe('asMechChoicesOfRepo', () => {
  CASES.forEach((thisCase, index) =>
    given(`[case${index + 1}] ${thisCase.description}`, () => {
      const mechs = useBeforeAll(async () => {
        const repo = genSampleRepoWithMechs({
          slug: 'choices',
          files: thisCase.files,
        });
        return getAllMechsOfRepo({}, repo.context);
      });

      when('[t0] its choices are asked', () => {
        then('the mechs are read with no fault', () => {
          expect(mechs.faults).toEqual([]);
        });

        then('the choices are as the case says', () => {
          expect(asMechChoicesOfRepo({ mechs })).toEqual(thisCase.expect);
        });
      });
    }),
  );
});
