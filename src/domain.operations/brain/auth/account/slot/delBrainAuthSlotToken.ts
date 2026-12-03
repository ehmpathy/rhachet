import { CLAUDE_AUTH_SLOT } from '@src/domain.operations/brain/auth/account/claude/claudeAuthSlot';
import { delKeyrackKeyHost } from '@src/domain.operations/keyrack/delKeyrackKeyHost';
import { genContextKeyrack } from '@src/domain.operations/keyrack/genContextKeyrack';
import { asKeyrackKeyReach } from '@src/domain.operations/keyrack/reach/asKeyrackKeyReach';

import { getOneBrainAuthSlotManifest } from './getOneBrainAuthSlotManifest';

/**
 * .what = remove one account's parked token from the keyrack
 * .why = case=12 — `del` forgets a parked account; its token leaves the keyrack
 * .note = idempotent: a slot already absent, or an owner with no keyrack, is a no-op
 * .note = the keyrack drops the manifest entry under its own host mutex, over a fresh read
 */
export const delBrainAuthSlotToken = async (input: {
  owner: string | null;
  email: string;
}): Promise<void> => {
  const context = genContextKeyrack({ owner: input.owner });
  const manifest = await getOneBrainAuthSlotManifest(input, context);
  if (!manifest) return;
  await delKeyrackKeyHost(
    {
      slug: CLAUDE_AUTH_SLOT.slug,
      reach: asKeyrackKeyReach({ exid: input.email }),
    },
    context,
  );
};
