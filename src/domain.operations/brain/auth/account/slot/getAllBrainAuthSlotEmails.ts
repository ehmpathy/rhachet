import type { KeyrackKeyReach } from '@src/domain.objects/keyrack';
import { CLAUDE_AUTH_SLOT } from '@src/domain.operations/brain/auth/account/claude/claudeAuthSlot';
import { genContextKeyrack } from '@src/domain.operations/keyrack/genContextKeyrack';
import { getAllKeyrackReachesForSlug } from '@src/domain.operations/keyrack/reach/getAllKeyrackReachesForSlug';

import { getOneBrainAuthSlotManifest } from './getOneBrainAuthSlotManifest';

/**
 * .what = the email of every account the keyrack holds a token for; null when the owner has no
 *   keyrack at all
 * .why = `get` lists each parked account (case=2); a null lets `get`, `use` and `del` name
 *   `rhx keyrack init` rather than the set of an account, since no account can be parked yet (D9)
 * .note = a keyrack no key here opens refuses (getOneBrainAuthSlotManifest)
 */
export const getAllBrainAuthSlotEmails = async (input: {
  owner: string | null;
}): Promise<string[] | null> => {
  // open the host manifest
  const manifest = await getOneBrainAuthSlotManifest(
    input,
    genContextKeyrack({ owner: input.owner }),
  );
  if (!manifest) return null;

  // list the reaches the slot holds, each named by its email
  const reaches = getAllKeyrackReachesForSlug({
    hosts: manifest.hosts,
    slug: CLAUDE_AUTH_SLOT.slug,
  });
  return asSlotReachEmails({ reaches });
};

/**
 * .what = the email each slot reach names
 * .why = a slot's reach exid IS the account's email (fulcrum F2)
 */
const asSlotReachEmails = (input: { reaches: KeyrackKeyReach[] }): string[] =>
  input.reaches.map((reach) => reach.exid);
