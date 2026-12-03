import type { ClaudeReplyStatus } from './asClaudeReplyStatus';
import { asClaudeUsageDriftFault } from './asClaudeUsageDriftFault';
import { asClaudeUsageReplyDrift } from './asClaudeUsageReplyDrift';
import { CLAUDE_OAUTH } from './claudeOauth';
import { getOneClaudeOauthReply } from './getOneClaudeOauthReply';

/**
 * .what = the raw usage reply an access token opens, checked for drift
 * .why = `get` casts it via `asBrainAuthUsageReadFromClaudeReply`; the cast stays pure and unit-tested,
 *   this read stays thin
 * .note = a reply that drifted reads as unreadable here, once, so every caller degrades that one
 *   read and the cast only ever sees a shape it reads
 * .note = an unreadable read names its cause in `fault`: the drift and the keys the reply held, or
 *   what the network said, so a shape drift never reads as an outage
 */
export const getOneClaudeUsageReply = async (input: {
  accessToken: string;
}): Promise<
  | { status: 'ok'; httpStatus: number | null; reply: unknown }
  | {
      status: Exclude<ClaudeReplyStatus, 'ok'>;
      httpStatus: number | null;
      fault: { kind: 'drift' | 'network'; detail: string } | null;
    }
> => {
  const reply = await getOneClaudeOauthReply({
    call: 'read',
    url: CLAUDE_OAUTH.url.usage,
    accessToken: input.accessToken,
    body: null,
  });
  if (reply.status !== 'ok')
    return {
      status: reply.status,
      httpStatus: reply.httpStatus,
      fault: reply.fault,
    };
  const drift = asClaudeUsageReplyDrift({ reply: reply.json });
  if (drift)
    return {
      status: 'unreadable',
      httpStatus: reply.httpStatus,
      fault: asClaudeUsageDriftFault({ drift }),
    };
  return { status: 'ok', httpStatus: reply.httpStatus, reply: reply.json };
};
