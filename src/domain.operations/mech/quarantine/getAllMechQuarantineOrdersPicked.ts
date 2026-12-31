import {
  daoMechQuarantineOrder,
  type MechQuarantineMarker,
} from '@src/access/daos/daoMechQuarantineOrder';
import {
  asMechQuarantineOrderPath,
  type MechQuarantinePlace,
} from '@src/access/daos/daoMechQuarantineOrder/asMechQuarantineOrderPath';
import type { MechQuarantineReach } from '@src/domain.objects/mech/MechQuarantineOrder';
import {
  genMechTreeDir,
  type MechTreeDir,
} from '@src/domain.operations/mech/invocation/genMechTreeDir';

/**
 * .what = what a person picks by: one left out, null, means each
 */
export type MechQuarantinePick = Omit<MechQuarantineReach, 'tree'>;

/**
 * .what = a quarantine that was picked: whom it reaches, and whose it is
 */
export interface MechQuarantinePicked {
  reach: Omit<MechQuarantineReach, 'tree'>;

  /** a worktree's own, or the grove's */
  of: 'tree' | 'grove';

  /** the worktree it is in; for the grove's, the one that asks */
  tree: MechTreeDir;
  marker: MechQuarantineMarker;
}

/**
 * .what = the quarantines that a pick takes, and those that still refuse some of it with those gone
 * .why = a `del`, its plan, and a snooze pick by the same words, so they take the same ones
 *
 * .note = `tree`: this worktree's own. `grove`: those of the grove, and each worktree's own, by its link (F349)
 * .note = a pick by skill never takes one of every skill: that one is wider, and is told of
 */
export const getAllMechQuarantineOrdersPicked = (
  input: { pick: MechQuarantinePick; scope: 'tree' | 'grove' },
  context: { tree: MechTreeDir },
): {
  picked: MechQuarantinePicked[];
  wider: MechQuarantineMarker[];

  /** those that reach here, where neither their path nor their text can say whom they are of */
  unnamed: MechQuarantineMarker[];
} => {
  const { pick, scope } = input;
  const own = getAllOfTree({ tree: context.tree });
  const ofGrove = daoMechQuarantineOrder.get.all({ place: { kind: 'grove' } });
  const picked: MechQuarantinePicked[] = [];
  const pickFrom = (from: {
    of: 'tree' | 'grove';
    tree: MechTreeDir;
    markers: MechQuarantineMarker[];
  }): void => {
    for (const marker of from.markers) {
      const reach = asReachPickedOrNull({ pick, marker });
      if (reach) picked.push({ reach, of: from.of, tree: from.tree, marker });
    }
  };
  pickFrom({ of: 'tree', tree: context.tree, markers: own });
  if (scope === 'grove') {
    pickFrom({ of: 'grove', tree: context.tree, markers: ofGrove });
    for (const gitroot of daoMechQuarantineOrder.trees.all()) {
      const tree = genMechTreeDir({ gitroot });
      if (!tree || tree.tree8 === context.tree.tree8) continue;
      pickFrom({ of: 'tree', tree, markers: getAllOfTree({ tree }) });
    }
  }

  const taken = new Set(picked.flatMap((one) => [one.marker.path]));
  return {
    picked,
    wider: [...own, ...ofGrove].filter(
      (marker) =>
        !taken.has(marker.path) &&
        marker.reach !== null &&
        isMet({ pick, reach: marker.reach }),
    ),
    unnamed: [...own, ...ofGrove].filter(
      (marker) => marker.reach === null && !taken.has(marker.path),
    ),
  };
};

/** its own, with each that waits in ram for its disk; one that is in both is one */
const getAllOfTree = (input: { tree: MechTreeDir }): MechQuarantineMarker[] => {
  const { tree, dir } = input.tree;
  const written = daoMechQuarantineOrder.get.all({
    place: { kind: 'tree', tree },
  });
  const waits = daoMechQuarantineOrder.get.all({
    place: { kind: 'unwritten', runtime: dir },
  });
  return [
    ...written,
    ...waits.filter(
      ({ reach }) =>
        reach === null ||
        daoMechQuarantineOrder.get.one({
          place: { kind: 'tree', tree },
          reach,
        }) === null,
    ),
  ];
};

/**
 * .note = one whose path was cut and whose text can't be read says no one's name. it is picked by its whole
 *   name alone, as its refusal prints it
 */
const asReachPickedOrNull = (input: {
  pick: MechQuarantinePick;
  marker: MechQuarantineMarker;
}): MechQuarantinePicked['reach'] | null => {
  const { pick, marker } = input;
  const { reach } = marker;
  if (reach === null)
    return isAtPath({ reach: pick, place: marker.place, path: marker.path })
      ? pick
      : null;
  const fits =
    (pick.skill === null || pick.skill === reach.skill) &&
    (pick.trigg === null || pick.trigg === reach.trigg) &&
    (pick.clone === null || pick.clone === reach.clone);
  return fits
    ? { skill: reach.skill, trigg: reach.trigg, clone: reach.clone }
    : null;
};

const isAtPath = (input: {
  reach: MechQuarantinePick;
  place: MechQuarantinePlace;
  path: string;
}): boolean =>
  asMechQuarantineOrderPath({
    place: input.place,
    reach: input.reach,
    file: 'json',
  }) === input.path;

/** whether some invocation is both picked and refused by it */
const isMet = (input: {
  pick: MechQuarantinePick;
  reach: MechQuarantinePicked['reach'];
}): boolean => {
  const { pick, reach } = input;
  return (['skill', 'trigg', 'clone'] as const).every(
    (one) =>
      pick[one] === null || reach[one] === null || pick[one] === reach[one],
  );
};
