import { z } from 'zod';

import {
  isMechBudgetStrike,
  schemaOfMechStamp,
} from '@src/access/daos/daoMechBudgetStrikes/isMechBudgetStrike';
import type { MechBudgetStrike } from '@src/domain.objects/mech/MechBudgetStrike';
import { MechQuarantineOrder } from '@src/domain.objects/mech/MechQuarantineOrder';
import { asJsonParsedOrNull } from '@src/infra/json/asJsonParsedOrNull';

const schemaOfOrder = z.object({
  skill: z.string().nullable(),
  trigg: z.string().nullable(),
  tree: z.string().nullable(),
  clone: z.string().nullable(),
  set: schemaOfMechStamp,
  grounds: z.union([
    z.object({
      strikes: z.array(z.custom<MechBudgetStrike>(isMechBudgetStrike)),
    }),
    z.object({ reason: z.string() }),
  ]),
  liftedBefore: schemaOfMechStamp.nullable(),
});

/**
 * .what = the text of a marker → the order it has; null where it can't be read
 *
 * .note = null never means that naught is quarantined: the marker is there, and that binds (`[i009]`)
 */
export const asMechQuarantineOrderOfText = (input: {
  text: string;
}): MechQuarantineOrder | null => {
  const read = schemaOfOrder.safeParse(
    asJsonParsedOrNull({ content: input.text }),
  );
  return read.success ? new MechQuarantineOrder(read.data) : null;
};
