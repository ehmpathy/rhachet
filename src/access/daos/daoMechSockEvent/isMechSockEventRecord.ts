import { z } from 'zod';

import { schemaOfMechStamp } from '@src/access/daos/daoMechBudgetStrikes/isMechBudgetStrike';
import type { MechSockEventRecord } from '@src/domain.objects/mech/MechSockEventRecord';
import { schemaOfIsoTimeStamp } from '@src/infra/time/schemaOfIsoTimeStamp';

const schemaOfEvent = z.object({
  trigg: z.string().startsWith('sock://'),
  clone: z.string().nullable(),
  exid: z.string().min(1),
  kind: z.string().nullable(),
  line: z.string(),
  occurredAt: schemaOfIsoTimeStamp.nullable(),
  observedAt: schemaOfIsoTimeStamp,
  triggs: z.record(
    z.string(),
    z.object({
      status: z.enum(['kept', 'served', 'failed']),
      tries: z.number(),

      // by any word: a newer rhachet may have one that this one lacks, and the event is owed all the same
      cause: z.string().nullable(),
      invocation: z.string().nullable(),
    }),
  ),
  dropped: schemaOfMechStamp.nullable(),
});

/**
 * .what = is it an event's record, each part of it there?
 * .why = it is read off the disk, and a crash, a person, or a newer rhachet may have written there
 */
export const isMechSockEventRecord = (
  value: unknown,
): value is MechSockEventRecord => schemaOfEvent.safeParse(value).success;
