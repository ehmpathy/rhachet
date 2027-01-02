import { given, then, when } from 'test-fns';

import { REPO_THIS_BUDGET_HOOK_ARGS } from '@src/domain.operations/brains/asRepoThisSweepCarrierRole';

import { isHookOfRepoSweep } from './isHookOfRepoSweep';

describe('isHookOfRepoSweep', () => {
  given('[case1] the sweep command under a `.this` author', () => {
    when('[t0] the test runs', () => {
      then('it is the sweep, with or without a bin prefix', () => {
        const author = 'repo=.this/role=any';
        expect(
          isHookOfRepoSweep({ author, command: REPO_THIS_BUDGET_HOOK_ARGS }),
        ).toEqual(true);
        expect(
          isHookOfRepoSweep({
            author,
            command: `bin/prefix ${REPO_THIS_BUDGET_HOOK_ARGS}`,
          }),
        ).toEqual(true);
      });
    });
  });

  given('[case2] a `.this` author whose command is no sweep', () => {
    when('[t0] the test runs', () => {
      then('it is not the sweep', () => {
        expect(
          isHookOfRepoSweep({
            author: 'repo=.this/role=any',
            command: 'echo a-hook-of-the-repo',
          }),
        ).toEqual(false);
      });
    });
  });

  given('[case3] the sweep command under the author of another role', () => {
    when('[t0] the test runs', () => {
      then('it is that role own hook, narrowed as its own', () => {
        expect(
          isHookOfRepoSweep({
            author: 'repo=bhrain/role=driver',
            command: REPO_THIS_BUDGET_HOOK_ARGS,
          }),
        ).toEqual(false);
      });
    });
  });
});
