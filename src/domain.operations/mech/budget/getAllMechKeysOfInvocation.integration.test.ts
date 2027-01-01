import { given, then, useBeforeAll, when } from 'test-fns';

import {
  genSampleMechGate,
  HELLO,
  WAX,
} from '@src/.test/infra/genSampleMechGate';
import type { MechBudgetKey } from '@src/domain.objects/mech/MechBudgetKey';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';

import { rmSync } from 'node:fs';
import { asMechCachePath } from './asMechCachePath';
import { getAllMechKeysOfInvocation } from './getAllMechKeysOfInvocation';

jest.setTimeout(60_000);

const FILES = {
  // each skill of this role has a wall, by its role's default
  package: [
    'budget:',
    "  sum: { proc: { width: 'TASK 9' } }",
    '  per: { default: { time: { wall: PT0.4S } } }',
  ],

  // this one has a limit, and none on its wall
  own: [
    "skills: { say.hello: { budget: { iron: { ram: { size: 'MiB 900' } } } } }",
  ],

  // and on one event each has a wall
  repo: [
    'triggs:',
    '  hook:',
    '    - source: hook://brain.onTool',
    '      budget: { time: { wall: PT0.4S } }',
  ],
};

const SURFER: RoleLinkRef = { repo: 'surfschool', role: 'surfer' };

const TEST_CASES: {
  description: string;
  given: { skill: string; trigg: string; role: RoleLinkRef | null };
  expect: { own: MechBudgetKey[]; sums: MechBudgetKey[] };
}[] = [
  {
    description: 'a call of a skill with a budget of its own',
    given: { skill: HELLO, trigg: 'call', role: null },
    expect: { own: ['iron.ram.size'], sums: [] },
  },
  {
    description: 'a call of one that has its role default, and its role sum',
    given: { skill: WAX, trigg: 'call', role: null },
    expect: { own: ['time.wall'], sums: ['proc.width'] },
  },
  {
    description: 'the same, on a cron that no line names',
    given: { skill: WAX, trigg: 'cron://PT1H', role: SURFER },
    expect: { own: ['time.wall'], sums: ['proc.width'] },
  },
  {
    description: 'an event that the repo has a budget for',
    given: { skill: HELLO, trigg: 'hook://brain.onTool', role: SURFER },
    expect: { own: ['time.wall', 'iron.ram.size'], sums: [] },
  },
  {
    description: 'another event',
    given: { skill: HELLO, trigg: 'hook://brain.onStop', role: SURFER },
    expect: { own: ['iron.ram.size'], sums: [] },
  },
];

describe('getAllMechKeysOfInvocation', () => {
  given('[case1] a file with a line for a skill, a role, and an event', () => {
    const gate = useBeforeAll(() =>
      genSampleMechGate({ slug: 'keys-of-invocation', files: FILES }),
    );
    afterAll(() => gate.teardown());

    for (const [index, thisCase] of TEST_CASES.entries())
      when(`[t${index}] ${thisCase.description}`, () => {
        then('its keys are the ones that the gate binds it by', async () => {
          const { skill, trigg, role } = thisCase.given;
          const keys = getAllMechKeysOfInvocation(
            { ...thisCase.given, invoke: '-' },
            { gitroot: gate.repo.gitroot },
          );
          expect(keys).toEqual(thisCase.expect);

          // the gate reads the same lines, and a wall is the key that shows
          const said = await gate.invoke({
            skill,
            trigg,
            flags: role
              ? ['--role', `repo=${role.repo}/role=${role.role}`]
              : [],
            does: 'sleep 1.2',
          });
          expect(said.verdicts.at(-1)).toEqual(
            keys.own.includes('time.wall') ? 'cancelled time.wall' : 'ended',
          );
        });
      });
  });

  given('[case2] a repo with no such file', () => {
    const gate = useBeforeAll(() =>
      genSampleMechGate({ slug: 'keys-of-none', files: FILES }),
    );
    when('[t0] its keys are asked for', () => {
      then('there are none', () => {
        const { gitroot } = gate.repo;
        rmSync(asMechCachePath({ gitroot, of: 'budgets' }));
        expect(
          getAllMechKeysOfInvocation(
            { skill: WAX, trigg: 'call', invoke: '-', role: null },
            { gitroot },
          ),
        ).toEqual({ own: [], sums: [] });
      });
    });
  });
});
