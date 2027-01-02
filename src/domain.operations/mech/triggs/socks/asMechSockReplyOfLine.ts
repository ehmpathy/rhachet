import { z } from 'zod';

import type {
  MechSockRefusedCause,
  MechSockReply,
} from '@src/domain.objects/mech/MechSockReply';
import { asJsonParsedOrNull } from '@src/infra/json/asJsonParsedOrNull';

const CAUSES = [
  'no-sock',
  'no-exid',
  'no-body',
  'no-kind',
  'bad-time',
  'no-recipient',
  'trigg-gone',
  'too-large',
  'too-many',
  'sock-full',
  'quarantined',
] as const satisfies MechSockRefusedCause[];

const schemaOfReply = z.union([
  z
    .object({ kept: z.string(), skipped: z.array(z.string()).default([]) })
    .transform(
      ({ kept, skipped }) => ({ word: 'kept', exid: kept, skipped }) as const,
    ),
  z
    .object({ repeat: z.string() })
    .transform(({ repeat }) => ({ word: 'repeat', exid: repeat }) as const),
  z
    .object({ filtered: z.string() })
    .transform(
      ({ filtered }) => ({ word: 'filtered', exid: filtered }) as const,
    ),
  z
    .object({ refused: z.enum(CAUSES), by: z.array(z.string()).default([]) })
    .transform(
      ({ refused, by }) => ({ word: 'refused', cause: refused, by }) as const,
    ),
]);

/**
 * .what = a line that a sock answered with → the reply it says; null where it is none of ours
 * .why = the way back from `asMechSockReplyLine`: a wake that died midway leaves a part of a line, or none
 */
export const asMechSockReplyOfLine = (input: {
  line: string;
}): MechSockReply | null => {
  if (input.line === 'heard') return { word: 'heard' };
  const read = schemaOfReply.safeParse(
    asJsonParsedOrNull({ content: input.line }),
  );
  return read.success ? read.data : null;
};
