import { asIsoTimeStamp } from 'iso-time';

import {
  type MechSockEventAtTrigg,
  MechSockEventRecord,
} from '@src/domain.objects/mech/MechSockEventRecord';

/**
 * .what = an event of `sock://github.events`, for the tree, at one trigg
 */
export const genSampleMechSockEvent = (input: {
  exid: string;
  trigg8: string;
  status: MechSockEventAtTrigg['status'];
  of?: Partial<MechSockEventRecord>;
}): MechSockEventRecord =>
  new MechSockEventRecord({
    trigg: 'sock://github.events',
    clone: null,
    exid: input.exid,
    kind: null,
    line: JSON.stringify({ exid: input.exid, body: null }),
    occurredAt: asIsoTimeStamp('2026-12-31T06:00:00Z'),
    observedAt: asIsoTimeStamp('2026-12-31T06:00:00Z'),
    triggs: {
      [input.trigg8]: {
        status: input.status,
        tries: 0,
        cause: null,
        invocation: null,
      },
    },
    dropped: null,
    ...input.of,
  });
