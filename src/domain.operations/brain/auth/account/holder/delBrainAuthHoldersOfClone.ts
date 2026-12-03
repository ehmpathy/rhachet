import type { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';

import { delBrainAuthHolder } from './delBrainAuthHolder';
import { getAllBrainAuthHoldersOfClone } from './getAllBrainAuthHoldersOfClone';

/**
 * .what = remove the holders a reaped clone leaves: at its slug and at its serial
 * .why = case=13 [t3] — `clone prune` sweeps a dead clone's copy as it reaps the clone, so a
 *   year-long token never lingers in a holder no one reads
 * .note = returns the scopes swept, for the caller to report; idempotent, so a retry is safe
 * .note = no account is lost: the keyrack keeps the parked token
 * .note = a slug that a kept clone still carries is left alone (`getAllBrainAuthHoldersOfClone`)
 */
export const delBrainAuthHoldersOfClone = (input: {
  home: string;
  clone: { serial: string; slug: string | null };
  slugsOfClonesKept: string[];
}): BrainAuthScope[] => {
  const held = getAllBrainAuthHoldersOfClone(input);
  held.forEach((scope) =>
    delBrainAuthHolder({ home: input.home, brain: 'claude', scope }),
  );
  return held;
};
