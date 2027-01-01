import type { IsoTimeStamp } from 'iso-time';

import type { MechInvocationOutcome } from '@src/domain.objects/mech/MechInvocationOutcome';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';

import {
  getAllMechInvocationsAliveSince,
  type MechInvocationAliveSince,
} from './getAllMechInvocationsAliveSince';

/**
 * .what = where an invocation found no room, whoever has that room now, the oldest first; none for any other outcome
 * .why = one that hangs is on no ledger, so without this whoever was refused can't tell it from a burst
 *
 * .note = it is a look at the moment after: one that ended meanwhile is not in it
 */
export const getAllMechInvocationsInTheWay = (
  input: {
    skill: string;

    /** the one that found no room, which is in no way of its own; null where it has no file */
    slug: string | null;
    outcome: MechInvocationOutcome;
    now: IsoTimeStamp;
  },
  context: { runtime: string | null },
): MechInvocationAliveSince[] => {
  const { skill, slug, outcome, now } = input;
  const full = asFullOrNull({ outcome });
  if (full === null) return [];
  const own = asRoleText({ skill });
  return getAllMechInvocationsAliveSince({ now }, context).filter(
    (one) =>
      one.slug !== slug &&
      (full === 'repo' ||
        (full === 'role' && asRoleText(one) === own) ||
        one.skill === skill),
  );
};

/** whose room was full */
const asFullOrNull = (input: {
  outcome: MechInvocationOutcome;
}): 'skill' | 'role' | 'repo' | null => {
  const { outcome } = input;
  if (outcome.how !== 'refused' && outcome.how !== 'cancelled') return null;
  if (outcome.cause === 'skill-full') return 'skill';
  if (outcome.cause === 'role-full' || outcome.cause === 'role-spent')
    return 'role';
  if (outcome.cause === 'repo-full' || outcome.cause === 'repo-spent')
    return 'repo';
  return null;
};

const asRoleText = (input: { skill: string }): string | null => {
  const mech = asMechOfAddress({ address: input.skill });
  return mech && `${mech.repo}/${mech.role}`;
};
