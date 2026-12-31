import type { IsoTimeStamp } from 'iso-time';

import {
  daoMechQuarantineOrder,
  type MechQuarantineMarker,
} from '@src/access/daos/daoMechQuarantineOrder';
import type {
  MechQuarantineOrder,
  MechQuarantineReach,
} from '@src/domain.objects/mech/MechQuarantineOrder';
import type { MechQuarantineSnooze } from '@src/domain.objects/mech/MechQuarantineSnooze';
import type { MechStamp } from '@src/domain.objects/mech/MechStamp';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import type { MechTreeDir } from '@src/domain.operations/mech/invocation/genMechTreeDir';
import {
  getOneRoleHomeRepo,
  type RoleHomeRepo,
} from '@src/domain.operations/role/getOneRoleHomeRepo';

import { asMechQuarantineDelCall } from './asMechQuarantineDelCall';
import {
  getAllMechQuarantineOrdersPicked,
  type MechQuarantinePick,
} from './getAllMechQuarantineOrdersPicked';
import { getOneMechSnoozeActive } from './getOneMechSnoozeActive';

/**
 * .what = one quarantine, with all that whoever looks at it needs: why, since when, how to end it
 */
export interface MechQuarantineSeen {
  /** whom it reaches; null where neither its path nor its text can say */
  reach: MechQuarantineReach | null;

  /** `unwritten` is one that waits in ram, for a disk that would not take it */
  place: MechQuarantineMarker['place']['kind'];
  marker: string;

  /** what it says; null where it can't be read, and it refuses all the same */
  order: MechQuarantineOrder | null;

  /** the calls it turned away since it was set; `past` where more than its count can say */
  refused: { count: number; past: 'most' | null };
  liftedBefore: MechStamp | null;

  /** the one that quiets it here now */
  snooze: MechQuarantineSnooze | null;

  /** the repo its skill is mended in; null where it is of every skill */
  home: RoleHomeRepo | null;

  /** the command that lifts it; null where none can name it */
  del: string | null;
}

/**
 * .what = the quarantines that a pick takes, each with what a person asks of one
 * .why = `quarantine get`, `statistics`, and `cost` tell of the same ones, by the same facts
 *
 * .note = `tree`: each that refuses some call in this worktree, the grove's among them. `grove`: each on
 *   the box
 */
export const getAllMechQuarantinesSeen = (
  input: {
    pick: MechQuarantinePick;
    scope: 'tree' | 'grove';
    now: IsoTimeStamp;
  },
  context: { tree: MechTreeDir },
): MechQuarantineSeen[] => {
  const { picked, wider, unnamed } = getAllMechQuarantineOrdersPicked(
    input,
    context,
  );
  const here = context.tree.tree;
  return [
    ...picked.flatMap((one) => [{ marker: one.marker, tree: one.tree.tree }]),
    ...[...wider, ...unnamed].flatMap((marker) => [{ marker, tree: here }]),
  ].flatMap(({ marker, tree }) => [
    asSeen({ marker, tree, now: input.now, gitroot: here }),
  ]);
};

const asSeen = (input: {
  marker: MechQuarantineMarker;
  tree: string;
  now: IsoTimeStamp;
  gitroot: string;
}): MechQuarantineSeen => {
  const { marker, tree, now, gitroot } = input;
  const { place, order, path } = marker;
  if (marker.reach === null)
    return {
      reach: null,
      place: place.kind,
      marker: path,
      order,
      refused: { count: 0, past: null },
      liftedBefore: null,
      snooze: null,
      home: null,
      del: null,
    };
  const { skill, trigg, clone } = marker.reach;
  const reach = {
    skill,
    trigg,
    tree: place.kind === 'grove' ? null : tree,
    clone,
  };
  const of = { place, reach: { skill, trigg, clone } };
  const mech = skill === null ? null : asMechOfAddress({ address: skill });
  return {
    reach,
    place: place.kind,
    marker: path,
    order,
    refused: daoMechQuarantineOrder.refused.get(of),
    liftedBefore: order?.liftedBefore ?? daoMechQuarantineOrder.lifted.get(of),
    snooze: getOneMechSnoozeActive({ marker, tree, now }),
    home: mech
      ? getOneRoleHomeRepo({
          ref: { repo: mech.repo },
          gitroot: reach.tree ?? gitroot,
        })
      : null,
    del: asMechQuarantineDelCall({ reach }),
  };
};
