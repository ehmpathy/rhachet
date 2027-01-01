import { given, then } from 'test-fns';

import { REPO_THIS_BUDGET_HOOK_ARGS } from '@src/domain.operations/brains/asRepoThisSweepCarrierRole';

import { isHookOfRepoSweep } from './isHookOfRepoSweep';

/**
 * .what = the truth table of the test that keeps the stop sweep on every actor
 * .why = a false yes would hand a hand-declared hook to a clone that never enrolled its role; a
 *        false no would leave a seat deaf to a budget or a mod fault at its stop, or refuse a bare
 *        enroll for the sweep of a role the ambient set left out
 */
const COMMAND_SWEEP = `npx rhachet ${REPO_THIS_BUDGET_HOOK_ARGS}`;

const TEST_CASES = [
  {
    description: 'the sweep, by the .this carrier: kept on every actor',
    given: { author: 'repo=.this/role=any', command: COMMAND_SWEEP },
    expect: true,
  },
  {
    description:
      'the sweep, carried by a .this role other than any: kept on every actor',
    given: { author: 'repo=.this/role=alpha', command: COMMAND_SWEEP },
    expect: true,
  },
  {
    description:
      'the sweep under a bin prefix an adapter sets: still matched by its args',
    given: {
      author: 'repo=.this/role=any',
      command: `./node_modules/.bin/rhachet ${REPO_THIS_BUDGET_HOOK_ARGS}`,
    },
    expect: true,
  },
  {
    description:
      'the same command, declared by hand in another repo role: narrowed as its own',
    given: { author: 'repo=demo/role=surfer', command: COMMAND_SWEEP },
    expect: false,
  },
  {
    description:
      'an author whose repo segment only starts with repo=.this: no match',
    given: { author: 'repo=.thisX/role=any', command: COMMAND_SWEEP },
    expect: false,
  },
  {
    description: 'a role slug .this under another repo: no match',
    given: { author: 'repo=demo/role=.this', command: COMMAND_SWEEP },
    expect: false,
  },
  {
    description: 'another .this hook: not the sweep',
    given: {
      author: 'repo=.this/role=any',
      command: 'npx rhachet roles boot --repo .this --role any',
    },
    expect: false,
  },
];

describe('isHookOfRepoSweep', () => {
  TEST_CASES.forEach((thisCase) =>
    given(thisCase.description, () => {
      then(`it answers ${thisCase.expect}`, () => {
        expect(isHookOfRepoSweep(thisCase.given)).toEqual(thisCase.expect);
      });
    }),
  );
});
