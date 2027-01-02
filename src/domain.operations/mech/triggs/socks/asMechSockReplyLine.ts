import type { MechSockReply } from '@src/domain.objects/mech/MechSockReply';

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
