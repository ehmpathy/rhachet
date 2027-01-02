import { ConstraintError } from 'helpful-errors';

import type { MechSockEventsPick } from '@src/domain.operations/mech/triggs/socks/getAllMechSockExidsPicked';

import { asMechSockEventStatusOfFlag } from './asMechSockEventStatusOfFlag';
import type { MechSockEventFlags } from './setMechSockEventFlagsInto';

/**
 * .what = which events an act is on: one by `--exid`, or each that failed
 * .why = never all, by a flag left out
 */
export const asMechSockEventsPickOfFlags = (input: {
  flags: MechSockEventFlags;
}): MechSockEventsPick => {
  const { exid } = input.flags;
  const status = asMechSockEventStatusOfFlag({ raw: input.flags.status });
  if (exid !== undefined && status === null) return { by: 'exid', exid };
  if (exid === undefined && status !== null) return { by: 'status', status };
  throw new ConstraintError(
    exid === undefined
      ? 'which events are meant?'
      : '--exid and --status are two ways to say which events are meant',
    {
      ...(exid === undefined ? {} : { exid, status }),
      hint: 'use --exid <exid> for one, or --status failed for each that failed',
    },
  );
};
