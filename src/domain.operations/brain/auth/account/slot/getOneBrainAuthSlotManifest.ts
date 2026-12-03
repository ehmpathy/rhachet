import { ConstraintError } from 'helpful-errors';

import { daoKeyrackHostManifest } from '@src/access/daos/daoKeyrackHostManifest';
import type { KeyrackHostManifest } from '@src/domain.objects/keyrack';
import type { genContextKeyrack } from '@src/domain.operations/keyrack/genContextKeyrack';
import { getKeyrackHostManifestPath } from '@src/domain.operations/keyrack/getKeyrackHostManifestPath';

import { existsSync } from 'node:fs';

/**
 * .what = the owner's keyrack host manifest, opened; null when the owner has no keyrack
 * .why = every slot op starts here, so each tells "no keyrack" from "a keyrack this shell cannot
 *   open" the same way, and names the fix for each
 * .note = a keyrack no key here opens refuses as a constraint, by the identity lookup the manifest
 *   read itself makes; a read or a write of the manifest needs that key, never a daemon unlock
 * .note = the read loads the manifest into the given keyrack context, so a write after it needs no
 *   second read
 */
export const getOneBrainAuthSlotManifest = async (
  input: { owner: string | null },
  context: ReturnType<typeof genContextKeyrack>,
): Promise<KeyrackHostManifest | null> => {
  // no keyrack for the owner
  const isManifestFound = existsSync(
    getKeyrackHostManifestPath({ owner: input.owner }),
  );
  if (!isManifestFound) return null;

  // a keyrack no key here opens
  const identity = await context.identity.getOne({ for: 'manifest' });
  if (!identity)
    throw new ConstraintError('no key in this shell opens the keyrack', {
      owner: input.owner ?? 'default',
      hint: `load the ssh key the keyrack was made with (ssh-add <key>), then retry; rhx keyrack status --owner ${input.owner ?? 'default'} shows its state`,
    });

  // open it
  const loaded = await daoKeyrackHostManifest.get(
    { owner: input.owner },
    context,
  );
  return loaded?.manifest ?? null;
};
