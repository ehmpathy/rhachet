import type { MechTreeDir } from '@src/domain.operations/mech/tree/genMechTreeDir';

import { spawnSync } from 'node:child_process';
import { getOneMechGatePath } from './gate/getOneMechGatePath';

/**
 * .what = end and settle each invocation here whose gate died, as any gate does before it starts one
 * .why = it counts in a width till then, and its strike and its record are owed (`[i008]`). in a worktree
 *   where no skill is run again, an init is who comes by
 *
 * .note = by the gate itself, `mech.gate reap`. so there is one judge of which gate is dead, and one hand
 *   that ends what it left (F380)
 * .note = `unable`: no gate here, or no node of this person's own. so none was watched here either
 */
export const setMechInvocationsLostReaped = (
  _input: Record<string, never>,
  context: { tree: MechTreeDir },
  options: { gate: ReturnType<typeof getOneMechGatePath> } = {
    gate: getOneMechGatePath(),
  },
): { kind: 'reaped' | 'unable' } => {
  const { path } = options.gate;
  if (path === null) return { kind: 'unable' };

  // the env is named, since node would hand a child under jest the one from before the test changed it
  const { status } = spawnSync(path, ['reap', context.tree.tree], {
    env: process.env,
    stdio: 'ignore',
  });
  return { kind: status === 0 ? 'reaped' : 'unable' };
};
