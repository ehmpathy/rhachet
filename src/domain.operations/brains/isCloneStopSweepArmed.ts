import { isHookAuthorOfEnrolledRoles } from '@src/domain.operations/enroll/isHookAuthorOfEnrolledRoles';

import { REPO_THIS_CARRIER_SLUG_FOR_MODS } from './asRepoThisSweepCarrierRole';
import { getAllRepoThisRolesWithHooks } from './getAllRepoThisRolesWithHooks';

/**
 * .what = whether the stop sweep fires for one clone: the repo arms it, and the clone's
 *         settings keep the carrier role's hook
 * .why = a clone keeps only the hooks its own roles author (`getSettingsForRoles`). a clone
 *        whose roles omit the carrier gets no stop hold, so its birth receipt must say the
 *        receipt is its one notice, even in an armed repo
 *
 * .note = the repo actor keeps the repo's hooks whole, so an armed repo arms every one of its
 *   clones; any other actor holds the sweep only where one of its roles is the carrier
 * .note = `isCarrierRelayed` says the birth already relayed the clone arm's carrier
 *   (`setRepoStopSweepArmForCloneBirth`): the clone dir that arms it is made a moment later, so
 *   the read below would not see it yet
 */
export const isCloneStopSweepArmed = (input: {
  gitroot: string;
  roles: string[];
  isRepoActor: boolean;
  isCarrierRelayed: boolean;
}): boolean => {
  const carrierSlug =
    getAllRepoThisRolesWithHooks({ gitroot: input.gitroot }).roles[0]?.slug ??
    (input.isCarrierRelayed ? REPO_THIS_CARRIER_SLUG_FOR_MODS : null);
  if (!carrierSlug) return false;
  if (input.isRepoActor) return true;
  return (
    isHookAuthorOfEnrolledRoles({
      author: `repo=.this/role=${carrierSlug}`,
      roles: input.roles,
    }) === true
  );
};
