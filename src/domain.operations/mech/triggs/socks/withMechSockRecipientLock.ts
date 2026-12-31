import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechSockRecipientRef } from '@src/domain.objects/mech/MechSockEventRecord';
import { asMechLockPath } from '@src/domain.operations/mech/invocation/asMechLockPath';
import { withFileLock } from '@src/infra/lock/withFileLock';

/**
 * .what = change the events of one sock for one recipient, with no peer at them
 * .why = two triggs may have one event, and each writes its own part of the one file. and of 200 senders at once
 *   no two may see the last place
 *
 * .note = never across an invocation: whoever sends to that recipient would wait as long as it takes
 * .note = a box with no runtime dir has no systemd that wakes us either, so there no peer is at them
 */
export const withMechSockRecipientLock = async <T>(
  input: { recipient: MechSockRecipientRef; runtime: string | null },
  logic: () => Promise<T>,
): Promise<T> => {
  const { recipient, runtime } = input;
  if (runtime === null) return logic();
  return withFileLock(
    {
      path: asMechLockPath({
        dir: runtime,
        of: {
          kind: 'sock-recipient',
          name: `${recipient.trigg} ${recipient.clone ?? 'tree'}`,
        },
      }),
      wait: MECH_BUILTIN_LIMITS.box.lockWait,
    },
    logic,
  );
};
