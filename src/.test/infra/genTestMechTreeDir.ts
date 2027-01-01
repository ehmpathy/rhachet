import { ConstraintError } from 'helpful-errors';

import {
  genMechTreeDir,
  type MechTreeDir,
} from '@src/domain.operations/mech/invocation/genMechTreeDir';

/**
 * .what = a worktree's runtime dir, for a test that can't go without one
 * .why = a box with none is told what it lacks, in place of a test that is red for no clear cause
 */
export const genTestMechTreeDir = (input: { gitroot: string }): MechTreeDir => {
  const { gitroot } = input;
  const tree = genMechTreeDir({ gitroot });
  if (!tree)
    throw new ConstraintError('this test needs a runtime dir of this person', {
      env: { XDG_RUNTIME_DIR: process.env.XDG_RUNTIME_DIR ?? null },
      hint: 'run it in a login session, or have one kept up: loginctl enable-linger',
    });
  return tree;
};
