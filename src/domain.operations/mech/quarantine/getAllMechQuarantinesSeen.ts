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
import { getOneMechCallOfAddress } from '@src/domain.operations/mech/address/getOneMechCallOfAddress';
import type { MechTreeOnDisk } from '@src/domain.operations/mech/tree/genMechTreeOnDisk';
import {
  getOneRoleHomeRepo,
  type RoleHomeRepo,
} from '@src/domain.operations/role/getOneRoleHomeRepo';

import {
  getAllMechQuarantineOrdersPicked,
  type MechQuarantineFound,
  type MechQuarantinePick,
} from './getAllMechQuarantineOrdersPicked';
import { getOneMechSnoozeActive } from './getOneMechSnoozeActive';

/**
 * .what = one quarantine, with all that whoever looks at it needs: why, and since when
 */
export interface MechQuarantineNamed {
  kind: 'named';
  reach: MechQuarantineReach;

  /** the command of a hook that its address names by a hash; null for any other, and where no one knows it any more */
  call: string | null;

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
}

/**
 * .what = a quarantine, or a marker that binds and can't say whom: its path was cut, and its text is torn
 */
export type MechQuarantineSeen =
  | MechQuarantineNamed
  | { kind: 'unnamed'; marker: string };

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
  context: { tree: MechTreeOnDisk },
): MechQuarantineSeen[] => {
  const { pick, scope, now } = input;
  const { picked, wider, unnamed } = getAllMechQuarantineOrdersPicked(
    { pick, among: scope === 'grove' ? 'grove' : 'here' },
    context,
  );
  return [
    ...[...picked, ...wider].flatMap((found) => [asNamed({ found, now })]),
    ...unnamed.flatMap(({ path }): MechQuarantineSeen[] => [
      { kind: 'unnamed', marker: path },
    ]),
  ];
};

const asNamed = (input: {
  found: MechQuarantineFound;
  now: IsoTimeStamp;
}): MechQuarantineNamed => {
  const { found, now } = input;
  const { reach, marker } = found;
  const { tree } = found.tree;
  const { place, order, path } = marker;
  const of = { place, reach };
  const mech =
    reach.skill === null ? null : asMechOfAddress({ address: reach.skill });
  return {
    kind: 'named',
    reach,
    call:
      reach.skill === null
        ? null
        : getOneMechCallOfAddress({ address: reach.skill }, { tree }),
    place: place.kind,
    marker: path,
    order,
    refused: daoMechQuarantineOrder.refused.get(of),
    liftedBefore: order?.liftedBefore ?? daoMechQuarantineOrder.lifted.get(of),
    snooze: getOneMechSnoozeActive({ marker, tree, now }),
    home:
      mech && getOneRoleHomeRepo({ ref: { repo: mech.repo }, gitroot: tree }),
  };
};
