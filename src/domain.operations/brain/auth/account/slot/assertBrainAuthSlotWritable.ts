import { ConstraintError } from 'helpful-errors';

import { genContextKeyrack } from '@src/domain.operations/keyrack/genContextKeyrack';

import { asBrainAuthKeyrackOwnerFlag } from './asBrainAuthKeyrackOwnerFlag';
import { getOneBrainAuthSlotManifest } from './getOneBrainAuthSlotManifest';

/**
 * .what = refuse when the owner's keyrack cannot take a token: none exists, or no key here opens it
 * .why = `set` runs this before the browser approval: a token minted with nowhere to park it is
 *   lost, so the human must hear of the keyrack's state first, with its fix
 * .note = the read loads the manifest into the given keyrack context, so a write after it needs no
 *   second read
 */
export const assertBrainAuthSlotWritable = async (
  input: { owner: string | null },
  context: ReturnType<typeof genContextKeyrack> = genContextKeyrack({
    owner: input.owner,
  }),
): Promise<void> => {
  const manifest = await getOneBrainAuthSlotManifest(input, context);
  if (manifest) return;
  throw new ConstraintError(
    'no keyrack for this owner, so a token cannot be parked',
    {
      owner: input.owner ?? 'default',
      hint: `rhx keyrack init${asBrainAuthKeyrackOwnerFlag(input)}   # then retry`,
    },
  );
};
