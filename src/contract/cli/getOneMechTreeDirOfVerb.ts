import { ConstraintError } from 'helpful-errors';

import {
  genMechTreeDir,
  type MechTreeDir,
} from '@src/domain.operations/mech/invocation/genMechTreeDir';

import type { ContextMechVerb } from './genContextMechVerb';

/**
 * .what = a worktree's own dir in the runtime dir, for a verb that has to lock, set, or lift
 * .why = a box with none has no budgets, crons, or socks, so whoever asks is told that, and what to do
 */
export const getOneMechTreeDirOfVerb = (
  context: Pick<ContextMechVerb, 'tree'>,
): MechTreeDir => {
  const dir = genMechTreeDir({ gitroot: context.tree.tree });
  if (dir) return dir;
  throw new ConstraintError('budgets, crons, and socks need ubuntu', {
    lack: 'a runtime dir of your own, as systemd makes one at each login',
    hint: 'on ubuntu, make one that stays with: loginctl enable-linger',
  });
};
