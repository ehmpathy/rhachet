import type { MechTriggDeclared } from '@src/domain.objects/mech/MechTriggDeclared';
import type { MechTriggInstalled } from '@src/domain.objects/mech/MechTriggInstalled';
import { genLookupMade } from '@src/utils/genLookupMade';

import { asMechTriggHashes } from './asMechTriggHashes';

/**
 * .what = an installed trigg, and the declared one that it is
 */
export interface MechTriggPair {
  installed: MechTriggInstalled;
  declared: MechTriggDeclared;
}

/** those of one role, on one address, that run one skill: only among these may one be another */
type Group = {
  installed: MechTriggInstalled[];
  declared: MechTriggDeclared[];
};

/**
 * .what = the triggs that units name, and those that files declare → which is which, and what is left of each
 * .why = an event is owed to a trigg, and a line of a file has no name of its own. so it is known by its call,
 *   and else by what it listens for: a line added above it, or an edit of its call, makes it no other one (F276)
 *
 * .note = the first line that fits: the same call; of a sock, the same filter, where no other left on either
 *   side has it (F279); of a cron, whatever is left, one by one, since any two alike run one skill at one tick (F280)
 */
export const asMechTriggsPaired = (input: {
  installed: MechTriggInstalled[];
  declared: MechTriggDeclared[];
}): {
  pairs: MechTriggPair[];
  installedLeft: MechTriggInstalled[];
  declaredLeft: MechTriggDeclared[];
} => {
  const groups = genLookupMade<string[], Group>({
    make: () => ({ installed: [], declared: [] }),
  });
  const groupOf = (one: MechTriggInstalled | MechTriggDeclared): Group =>
    groups.get([one.role.repo, one.role.role, one.trigg, one.skill]);
  for (const one of input.installed) groupOf(one).installed.push(one);
  for (const one of input.declared) groupOf(one).declared.push(one);

  const pairs = groups.all().flatMap((group) => {
    const ofCall = asPairsOfSame({
      ...group,
      isSame: (a, b) => a.call8 === asMechTriggHashes({ declared: b }).call8,
    });
    const left = asGroupLeft({ group, pairs: ofCall });
    return [
      ...ofCall,
      ...(group.installed[0]?.kind === 'cron'
        ? asPairsInOrder(left)
        : asPairsOfFilter(left)),
    ];
  });
  const { installed, declared } = asGroupLeft({ group: input, pairs });
  return { pairs, installedLeft: installed, declaredLeft: declared };
};

/**
 * .what = each installed one with the first declared one that is the same, by the word of its caller
 */
const asPairsOfSame = (
  input: Group & {
    isSame: (a: MechTriggInstalled, b: MechTriggDeclared) => boolean;
  },
): MechTriggPair[] =>
  input.installed.reduce<MechTriggPair[]>((pairs, installed) => {
    const declared = input.declared.find(
      (one) =>
        input.isSame(installed, one) &&
        !pairs.some((pair) => pair.declared === one),
    );
    return declared ? [...pairs, { installed, declared }] : pairs;
  }, []);

/**
 * .what = socks by their filter, where one alone has it on each side: of two alike no one can tell which is which
 */
const asPairsOfFilter = (group: Group): MechTriggPair[] =>
  group.installed.flatMap((installed) => {
    const { filter8 } = installed;
    const peers = group.installed.filter((one) => one.filter8 === filter8);
    const [declared, ...others] = group.declared.filter(
      (one) => asMechTriggHashes({ declared: one }).filter8 === filter8,
    );
    return declared && others.length === 0 && peers.length === 1
      ? [{ installed, declared }]
      : [];
  });

/**
 * .what = crons one by one: the installed by name, the declared as their file has them
 */
const asPairsInOrder = (group: Group): MechTriggPair[] =>
  [...group.installed]
    .sort((a, b) => (a.trigg8 < b.trigg8 ? -1 : 1))
    .flatMap((installed, at) => {
      const declared = group.declared[at];
      return declared ? [{ installed, declared }] : [];
    });

/**
 * .what = what of a group is in no pair
 */
const asGroupLeft = (input: {
  group: Group;
  pairs: MechTriggPair[];
}): Group => ({
  installed: input.group.installed.filter(
    (one) => !input.pairs.some((pair) => pair.installed === one),
  ),
  declared: input.group.declared.filter(
    (one) => !input.pairs.some((pair) => pair.declared === one),
  ),
});
