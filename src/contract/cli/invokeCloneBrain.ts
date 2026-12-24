import type { Command } from 'commander';

import { invokeCloneBrainGet } from './invokeCloneBrainGet';
import { invokeCloneBrainSet } from './invokeCloneBrainSet';
import { invokeCloneBrainUnpin } from './invokeCloneBrainUnpin';

/**
 * .what = register the `rhx clone brain` subgroup: get, set, unpin
 * .why = a seat owner reads, sets, and pins a clone's brain choice, so a route, a hook,
 *   or a peer cannot move a pinned seat
 */
export const invokeCloneBrain = ({ clone }: { clone: Command }): void => {
  const brain = clone
    .command('brain')
    .description("read, set, or pin a clone's brain choice: get, set, unpin");

  invokeCloneBrainGet({ brain });
  invokeCloneBrainSet({ brain });
  invokeCloneBrainUnpin({ brain });
};
