import type { BrainAuthHolder } from '@src/domain.objects/BrainAuthHolder';

import { getAllBrainAuthHolders } from './getAllBrainAuthHolders';

/**
 * .what = every holder that carries this account, at any scope
 * .why = `set` renews each copy of an account it re-mints, and `del` refuses or sweeps by them;
 *   both ask the same question of the holders dir
 */
export const getAllBrainAuthHoldersOfEmail = (input: {
  home: string;
  brain: string;
  email: string;
}): BrainAuthHolder[] =>
  getAllBrainAuthHolders({ home: input.home, brain: input.brain }).filter(
    (holder) => holder.email === input.email,
  );
