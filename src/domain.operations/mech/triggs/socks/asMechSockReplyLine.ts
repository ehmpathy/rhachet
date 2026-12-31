import { z } from 'zod';

import type {
  MechSockRefusedCause,
  MechSockReply,
} from '@src/domain.objects/mech/MechSockReply';
import { asJsonParsedOrNull } from '@src/infra/json/asJsonParsedOrNull';

/**
 * .what = a reply → the one line that says it, its line break left out
 * .why = a sender's program reads it, whatever it is written in: `{"kept":"gh:81aa"}`
 */
export const asMechSockReplyLine = (input: {
  reply: MechSockReply;
}): string => {
  const { reply } = input;
  if (reply.word === 'heard') return 'heard';
  if (reply.word === 'refused')
    return JSON.stringify({
      refused: reply.cause,
      ...(reply.by.length > 0 ? { by: reply.by } : {}),
    });
  if (reply.word === 'kept' && reply.skipped.length > 0)
    return JSON.stringify({ kept: reply.exid, skipped: reply.skipped });
  return JSON.stringify({ [reply.word]: reply.exid });
};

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
 * .what = the way back; null where it is no reply of ours, as from a wake that died midway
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
