import { type IsoTimeStamp, toMillisecondsSinceEpoch } from 'iso-time';

import type { MechQuarantineMarker } from '@src/access/daos/daoMechQuarantineOrder';
import { daoMechQuarantineOrder } from '@src/access/daos/daoMechQuarantineOrder';
import type { MechQuarantineSnooze } from '@src/domain.objects/mech/MechQuarantineSnooze';

/**
 * .what = the snooze that quiets a quarantine in one worktree now; null where none does
 * .why = a file on disk is not yet a snooze that counts: its end has to be ahead, and its marker no newer
 *   than it is (F300)
 *
 * .note = a worktree's snooze of the grove's may outlast that marker, so a later one is told of again
 */
export const getOneMechSnoozeActive = (input: {
  marker: MechQuarantineMarker;
  tree: string;
  now: IsoTimeStamp;
}): MechQuarantineSnooze | null => {
  const { marker, tree, now } = input;
  if (marker.reach === null) return null;
  const snooze = daoMechQuarantineOrder.snooze.get({
    tree,
    of: marker.place.kind === 'grove' ? 'grove' : 'tree',
    reach: marker.reach,
  });
  if (snooze === null) return null;
  const since = toMillisecondsSinceEpoch(snooze.range.since);
  const until = toMillisecondsSinceEpoch(snooze.range.until);
  if (until <= toMillisecondsSinceEpoch(now)) return null;
  const setAt = marker.order?.set.occurredAt ?? null;
  if (setAt !== null && toMillisecondsSinceEpoch(setAt) > since) return null;
  return snooze;
};
