import { CLAUDE_OAUTH } from '@src/domain.operations/brain/auth/account/claude/claudeOauth';
import { getOneClaudeProfile } from '@src/domain.operations/brain/auth/account/claude/getOneClaudeProfile';
import {
  type ClaudeTokenMinted,
  getOneClaudeTokenMinted,
} from '@src/domain.operations/brain/auth/account/claude/getOneClaudeTokenMinted';
import { getOneClaudeUsageReply } from '@src/domain.operations/brain/auth/account/claude/getOneClaudeUsageReply';
import { assertBrainAuthSlotWritable } from '@src/domain.operations/brain/auth/account/slot/assertBrainAuthSlotWritable';
import { delBrainAuthSlotToken } from '@src/domain.operations/brain/auth/account/slot/delBrainAuthSlotToken';
import { getAllBrainAuthSlotEmails } from '@src/domain.operations/brain/auth/account/slot/getAllBrainAuthSlotEmails';
import { getOneBrainAuthSlotToken } from '@src/domain.operations/brain/auth/account/slot/getOneBrainAuthSlotToken';
import { setBrainAuthSlotToken } from '@src/domain.operations/brain/auth/account/slot/setBrainAuthSlotToken';
import { dispatchBrowserOpen } from '@src/infra/host/dispatchBrowserOpen';

/**
 * .what = the deps every brain auth account op reaches past this process: the keyrack slots, the
 *   provider's mint and reads
 * .why = `set`, `get`, `use` and `del` share one seam, so a test runs each op whole over a temp home
 *   with an in-memory keyrack and a fake provider, while the order of writes stays the real code's
 * .note = shared by every brain auth op, so it is a named shape rather than an inline one
 *   (rule.forbid.io-as-domain-objects, its reuse exception)
 */
export type ContextBrainAuthAccount = {
  getSlotToken: typeof getOneBrainAuthSlotToken;
  setSlotToken: typeof setBrainAuthSlotToken;
  delSlotToken: typeof delBrainAuthSlotToken;
  getSlotEmails: typeof getAllBrainAuthSlotEmails;
  assertSlotWritable: typeof assertBrainAuthSlotWritable;
  mintToken: () => Promise<ClaudeTokenMinted>;
  getProfile: typeof getOneClaudeProfile;
  getUsageReply: typeof getOneClaudeUsageReply;
};

/**
 * .what = the real deps: the keyrack, claude's oauth endpoints, and the desktop browser
 * .why = the default every caller outside a test takes
 * .note = the mint prints its url to stderr, so stdout stays clean for `--output json` and a box
 *   with no desktop still reaches the page
 */
export const genContextBrainAuthAccount = (): ContextBrainAuthAccount => ({
  getSlotToken: getOneBrainAuthSlotToken,
  setSlotToken: setBrainAuthSlotToken,
  delSlotToken: delBrainAuthSlotToken,
  getSlotEmails: getAllBrainAuthSlotEmails,
  assertSlotWritable: assertBrainAuthSlotWritable,
  mintToken: () =>
    getOneClaudeTokenMinted(
      { timeoutMs: CLAUDE_OAUTH.approvalTimeoutMs },
      {
        openBrowser: dispatchBrowserOpen,
        announce: ({ url }) =>
          console.error(
            `ℹ approve access in the browser that opens; if none opens, visit\n  ${url}`,
          ),
      },
    ),
  getProfile: getOneClaudeProfile,
  getUsageReply: getOneClaudeUsageReply,
});
