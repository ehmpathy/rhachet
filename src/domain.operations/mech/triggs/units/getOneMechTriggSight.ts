import type { MechTriggDeclared } from '@src/domain.objects/mech/MechTriggDeclared';
import type { MechTriggInstalled } from '@src/domain.objects/mech/MechTriggInstalled';
import type { MechTriggsView } from '@src/domain.objects/mech/MechTriggsView';
import { asMechTriggHashes } from '@src/domain.operations/mech/triggs/asMechTriggHashes';
import { getAllMechCarriersOfRole } from '@src/domain.operations/mech/triggs/getAllMechCarriersOfRole';

/**
 * .what = how an installed trigg looks from here
 *
 * .note = `uncarried`: no one here has its role any more, which is proof to anyone that it is to go
 * .note = `seen`: its role declares it, as it was installed but for its call, and someone here has that role
 * .note = `unseen`: it can't be told whether it is to stay. by `role`, what would say so can't be read; by
 *   `filter`, it is declared with another one; by `absent`, this checkout hasn't it
 */
export type MechTriggSight =
  | { word: 'uncarried' }
  | { word: 'seen' }
  | { word: 'unseen'; cause: 'role' | 'filter' | 'absent' };

/**
 * .what = an installed trigg, and the declared one that it is → how it looks from here, by the first that fits
 * .why = the wake and the sync both act on it, so a rebase, a typo, and a dead link each cost a wait, and
 *   take naught away (F266)
 */
export const getOneMechTriggSight = (input: {
  installed: MechTriggInstalled;

  /** the one it is, by `asMechTriggsPaired`; null where this checkout has none */
  declared: MechTriggDeclared | null;
  view: Pick<MechTriggsView, 'roles' | 'tree' | 'clones' | 'git' | 'leftOut'>;
}): MechTriggSight => {
  const { installed, declared, view } = input;
  const { role } = installed;
  const carriers = getAllMechCarriersOfRole({ role, view });
  const isCarried = carriers.tree === 'carries' || carriers.clones.length > 0;
  const status = view.roles.find(
    ({ ref }) => ref.repo === role.repo && ref.role === role.role,
  )?.status;

  // a role of this repo's own is a file of this commit, and a commit no one chose says that none is gone
  const isGone = !status && role.repo !== '.this' && !view.git;
  if (
    isGone ||
    view.leftOut.includes(installed.kind) ||
    (installed.carrier !== 'tree' && !isCarried)
  )
    return { word: 'uncarried' };
  const isFilterSame =
    declared !== null &&
    asMechTriggHashes({ declared }).filter8 === installed.filter8;
  if (isFilterSame && isCarried) return { word: 'seen' };
  if (
    status === 'unread' ||
    (installed.carrier === 'tree' && carriers.tree === 'unread')
  )
    return { word: 'unseen', cause: 'role' };
  return {
    word: 'unseen',
    cause: declared && isCarried ? 'filter' : 'absent',
  };
};
