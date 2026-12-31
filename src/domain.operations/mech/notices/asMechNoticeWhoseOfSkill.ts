import type { MechNoticeWhose } from '@src/domain.objects/mech/MechNoticeFact';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';

/**
 * .what = who is told of a skill: each clone that carries its role; and everyone, where it is of no one role
 */
export const asMechNoticeWhoseOfSkill = (input: {
  skill: string | null;

  /** who is told where no one here has that role */
  ifNone: Extract<MechNoticeWhose, { kind: 'roles' }>['ifNone'];
}): MechNoticeWhose => {
  const { skill, ifNone } = input;
  const mech = skill === null ? null : asMechOfAddress({ address: skill });
  return mech
    ? {
        kind: 'roles',
        roles: [{ repo: mech.repo, role: mech.role }],
        ifNone,
      }
    : { kind: 'everyone' };
};
