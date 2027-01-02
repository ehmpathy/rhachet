import type { MechSockRecipientRef } from '@src/domain.objects/mech/MechSockEventRecord';

import { asCloneSerialOfFlag } from './asCloneSerialOfFlag';
import type { MechSockEventFlags } from './setMechSockEventFlagsInto';

/**
 * .what = whose events are meant: one clone's, or the worktree's own where no clone is named
 * .why = `get`, `set`, and `del` each act on one recipient's events, by the same flag
 */
export const asMechSockRecipientOfFlag = (
  input: { trigg: MechSockRecipientRef['trigg']; flags: MechSockEventFlags },
  context: { gitroot: string },
): MechSockRecipientRef => ({
  trigg: input.trigg,
  clone: asCloneSerialOfFlag(
    { flag: '--for-clone', raw: input.flags.forClone },
    context,
  ),
});
