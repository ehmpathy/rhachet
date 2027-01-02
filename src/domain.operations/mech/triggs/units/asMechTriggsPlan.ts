import type { MechTriggDeclared } from '@src/domain.objects/mech/MechTriggDeclared';
import type { MechTriggInstalled } from '@src/domain.objects/mech/MechTriggInstalled';
import type { MechTriggsView } from '@src/domain.objects/mech/MechTriggsView';
import { asMechTriggHashes } from '@src/domain.operations/mech/triggs/asMechTriggHashes';
import { asMechTriggsPaired } from '@src/domain.operations/mech/triggs/asMechTriggsPaired';
import { getAllMechCarriersOfRole } from '@src/domain.operations/mech/triggs/getAllMechCarriersOfRole';

import {
  getOneMechTriggSight,
  type MechTriggSight,
} from './getOneMechTriggSight';

/** what a unit has of a trigg that may be edited since */
type Hash = 'filter' | 'call' | 'carrier';

/**
 * .what = what a sync does with one trigg
 *
 * .note = `wait`: it is declared and carried, and an init has to install it, since what this one stands on may
 *   be an older commit
 */
export type MechTriggStep =
  | { word: 'stay'; installed: MechTriggInstalled; sight: MechTriggSight }
  | {
      word: 'rewrite';
      installed: MechTriggInstalled;

      /** what it reads from now on, and which of its hashes are new */
      next: MechTriggInstalled;
      anew: Hash[];
    }
  | { word: 'go'; installed: MechTriggInstalled; sight: MechTriggSight }
  | {
      word: 'add';
      declared: MechTriggDeclared;
      carrier: MechTriggInstalled['carrier'];
    }
  | { word: 'wait'; declared: MechTriggDeclared };

/**
 * .what = what is installed, and what a look shows → what a sync does with each (F283)
 * .why = an init is someone's own word that the checkout is as they want it. an enroll and an exit happen on
 *   any commit, and an init does amid a rebase, so what those can't see they leave as it is, and what they
 *   see that isn't installed they leave to an init (F277)
 *
 * .note = with no disk and no systemd, so each case has its word here, and a stop can ask what an init would do
 */
export const asMechTriggsPlan = (input: {
  installed: MechTriggInstalled[];
  view: MechTriggsView;

  /** who syncs: an init, or an enroll or an exit, which no one meant as a word on the checkout */
  by: 'init' | 'clone';
}): MechTriggStep[] => {
  const { installed, view } = input;
  const isMeant = input.by === 'init' && !view.git;
  const { pairs, declaredLeft } = asMechTriggsPaired({
    installed,
    declared: view.declared,
  });

  // each that a unit names
  const ofInstalled = installed.flatMap((one): MechTriggStep[] => {
    const declared =
      pairs.find((pair) => pair.installed === one)?.declared ?? null;
    const sight = getOneMechTriggSight({ installed: one, declared, view });
    if (sight.word === 'uncarried')
      return [{ word: 'go', installed: one, sight }];
    const stays: MechTriggStep = { word: 'stay', installed: one, sight };
    if (!isMeant) return [stays];
    if (sight.word === 'unseen' && sight.cause === 'role') return [stays];
    if (sight.word === 'unseen' && sight.cause === 'absent')
      return [{ word: 'go', installed: one, sight }];
    if (!declared) return [stays];

    // it is declared here, so its hashes are to be as it is now
    const { tree } = getAllMechCarriersOfRole({ role: one.role, view });
    const next: MechTriggInstalled = {
      ...one,
      ...asMechTriggHashes({ declared }),
      carrier:
        tree === 'unread' ? one.carrier : tree === 'carries' ? 'tree' : 'clone',
    };
    const anew: Hash[] = [
      ...(next.filter8 === one.filter8 ? [] : (['filter'] as const)),
      ...(next.call8 === one.call8 ? [] : (['call'] as const)),
      ...(next.carrier === one.carrier ? [] : (['carrier'] as const)),
    ];
    return anew.length === 0
      ? [stays]
      : [{ word: 'rewrite', installed: one, next, anew }];
  });

  // each that none does
  const ofDeclared = declaredLeft.flatMap((declared): MechTriggStep[] => {
    const { role } = declared;
    const { tree, clones } = getAllMechCarriersOfRole({ role, view });
    if (view.leftOut.includes(declared.kind)) return [];
    if (tree !== 'carries' && clones.length === 0) return [];
    const isOfOneNamed = installed.some(
      (one) => one.role.repo === role.repo && one.role.role === role.role,
    );
    const isAdded = isMeant
      ? tree !== 'unread'
      : tree === 'not' && !isOfOneNamed;
    return isAdded
      ? [
          {
            word: 'add',
            declared,
            carrier: tree === 'carries' ? 'tree' : 'clone',
          },
        ]
      : [{ word: 'wait', declared }];
  });
  return [...ofInstalled, ...ofDeclared];
};
