import {
  daoMechQuarantineOrder,
  type MechQuarantineMarker,
} from '@src/access/daos/daoMechQuarantineOrder';
import { asMechQuarantineOrderPath } from '@src/access/daos/daoMechQuarantineOrder/asMechQuarantineOrderPath';
import type { MechQuarantineReach } from '@src/domain.objects/mech/MechQuarantineOrder';
import {
  genMechTreeOnDisk,
  type MechTreeOnDisk,
} from '@src/domain.operations/mech/tree/genMechTreeOnDisk';

/**
 * .what = what a person picks by: one left out, null, means each
 */
export type MechQuarantinePick = Omit<MechQuarantineReach, 'tree'>;

/**
 * .what = a quarantine that is there, and all whom it reaches
 */
export interface MechQuarantineFound {
  reach: MechQuarantineReach;
  marker: MechQuarantineMarker;

  /** the worktree it is in; for the grove's, the one that asks */
  tree: MechTreeOnDisk;
}

/**
 * .what = the quarantines that a pick takes, and those that still refuse some of it with those gone
 * .why = a `del`, its plan, and a snooze pick by the same words, so they take the same ones
 *
 * .note = among `tree`: this worktree's own. `here`: those and the grove's, so each that refuses a call
 *   here. `grove`: the grove's, and each worktree's own, by its link (F349)
 * .note = a pick by skill never takes one of every skill: that one is wider, and is told of
 */
export const getAllMechQuarantineOrdersPicked = (
  input: { pick: MechQuarantinePick; among: 'tree' | 'here' | 'grove' },
  context: { tree: MechTreeOnDisk },
): {
  picked: MechQuarantineFound[];
  wider: MechQuarantineFound[];

  /** those that reach here, where neither their path nor their text can say whom they are of */
  unnamed: MechQuarantineMarker[];
} => {
  const { pick, among } = input;
  const own = getAllOfTree(context);
  const ofGrove = daoMechQuarantineOrder.get
    .all({ place: { kind: 'grove' } })
    .flatMap((marker) => [{ marker, tree: context.tree }]);
  const ofPeers =
    among === 'grove'
      ? daoMechQuarantineOrder.trees.all().flatMap((gitroot) => {
          const tree = genMechTreeOnDisk({ gitroot });
          return tree.tree8 === context.tree.tree8
            ? []
            : getAllOfTree({ tree });
        })
      : [];
  const picked = [
    ...own,
    ...(among === 'tree' ? [] : ofGrove),
    ...ofPeers,
  ].flatMap((one) => {
    const reach = asReachPickedOrNull({ pick, marker: one.marker });
    return reach ? [asFound({ ...one, reach })] : [];
  });
  const taken = new Set(picked.flatMap((one) => [one.marker.path]));
  const others = [...own, ...ofGrove].filter(
    ({ marker }) => !taken.has(marker.path),
  );
  return {
    picked,
    wider: others.flatMap((one) => {
      const { reach } = one.marker;
      return reach && isMet({ pick, reach })
        ? [asFound({ ...one, reach })]
        : [];
    }),
    unnamed: others.flatMap(({ marker }) =>
      marker.reach === null ? [marker] : [],
    ),
  };
};

const asFound = (input: {
  marker: MechQuarantineMarker;
  tree: MechTreeOnDisk;
  reach: MechQuarantinePick;
}): MechQuarantineFound => {
  const { marker, tree } = input;
  const { skill, trigg, clone } = input.reach;
  return {
    reach: {
      skill,
      trigg,
      tree: marker.place.kind === 'grove' ? null : tree.tree,
      clone,
    },
    marker,
    tree,
  };
};

/** its own, with each that waits in ram for its disk; one that is in both is one */
const getAllOfTree = (input: {
  tree: MechTreeOnDisk;
}): { marker: MechQuarantineMarker; tree: MechTreeOnDisk }[] => {
  const { tree, dir } = input.tree;
  const written = daoMechQuarantineOrder.get.all({
    place: { kind: 'tree', tree },
  });
  const waits =
    dir === null
      ? []
      : daoMechQuarantineOrder.get.all({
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
  ].flatMap((marker) => [{ marker, tree: input.tree }]);
};

/**
 * .note = one whose path was cut and whose text can't be read says no one's name. it is picked by its whole
 *   name alone, as its refusal prints it
 */
const asReachPickedOrNull = (input: {
  pick: MechQuarantinePick;
  marker: MechQuarantineMarker;
}): MechQuarantinePick | null => {
  const { pick, marker } = input;
  const { reach, place, path } = marker;
  if (reach === null) {
    const own = asMechQuarantineOrderPath({ place, reach: pick, file: 'json' });
    return own === path ? pick : null;
  }
  const fits = PICKED_BY.every(
    (one) => pick[one] === null || pick[one] === reach[one],
  );
  return fits ? reach : null;
};

/** whether some invocation is both picked and refused by it */
const isMet = (input: {
  pick: MechQuarantinePick;
  reach: MechQuarantinePick;
}): boolean => {
  const { pick, reach } = input;
  return PICKED_BY.every(
    (one) =>
      pick[one] === null || reach[one] === null || pick[one] === reach[one],
  );
};

const PICKED_BY = ['skill', 'trigg', 'clone'] as const;
