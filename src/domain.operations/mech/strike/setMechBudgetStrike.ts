import {
  type IsoDuration,
  type IsoTimeStamp,
  toMillisecondsSinceEpoch,
} from 'iso-time';

import { daoMechBudgetStrikes } from '@src/access/daos/daoMechBudgetStrikes';
import { daoMechNotice } from '@src/access/daos/daoMechNotice';
import { daoMechQuarantineOrder } from '@src/access/daos/daoMechQuarantineOrder';
import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechBudgetStrike } from '@src/domain.objects/mech/MechBudgetStrike';
import { MechQuarantineOrder } from '@src/domain.objects/mech/MechQuarantineOrder';
import {
  type MechMarkerWritten,
  setMechQuarantineMarkerWithinLock,
} from '@src/domain.operations/mech/quarantine/setMechQuarantineMarkerWithinLock';
import { withMechSkillLock } from '@src/domain.operations/mech/quarantine/withMechSkillLock';
import type { MechTreeDir } from '@src/domain.operations/mech/tree/genMechTreeDir';

import { asMechBudgetStrikeWindow } from './asMechBudgetStrikeWindow';

/**
 * .what = what came of a strike
 *
 * .note = `lifted`: it is from before the last lift, so it counts no more
 */
export type MechStrikeSettled =
  | { kind: 'lifted' }
  | {
      kind: 'counted';

      /** how many there are by now, this one among them */
      count: number;
      window: IsoDuration;

      /** the quarantine that this one set, or that was there; null where there is none yet */
      quarantine:
        | { by: 'this'; order: MechQuarantineOrder; marker: MechMarkerWritten }
        | { by: 'earlier' }
        | null;
    };

/**
 * .what = count one breach against a skill on a trigg, and quarantine it at the third
 * .why = one slow run may be bad luck, and three within the window are not. so the third writes the marker,
 *   under the lock it was counted under: two at the same instant set one
 *
 * .note = one per invocation, however often that is settled (`[i008]`). the third is looked for each time, so
 *   a settler that died between the strike and the marker is finished by the next
 * .note = one that died after the marker may have left no record of it. so a strike that the marker rests on is
 *   `by: 'this'` each time: that record may be there twice, and is never lost
 * .note = whoever called a skill saw its strike. no one sees one on a hook, a cron, or a sock, nor one of a
 *   box, whoever filled it. so that leaves a mark, and the next stop tells it. a pair has one mark, which takes over what the last one had untold (F240)
 */
export const setMechBudgetStrike = async (
  input: {
    skill: string;
    trigg: string;

    /** the clone it was for, where it was an event of that clone alone; else null, for all */
    clone: string | null;
    strike: MechBudgetStrike;
    now: IsoTimeStamp;
  },
  context: { tree: MechTreeDir },
): Promise<MechStrikeSettled> => {
  const { skill, trigg, clone, strike, now } = input;
  const { tree, dir } = context.tree;
  const reach = { skill, trigg, clone };
  const place = { kind: 'tree', tree } as const;
  const window = asMechBudgetStrikeWindow({ trigg });
  return withMechSkillLock(
    { skill, of: 'tree', tree: context.tree },
    async () => {
      // a lift forgives all that was before it
      const lifted = daoMechQuarantineOrder.lifted.get({ place, reach });
      if (
        lifted &&
        toMillisecondsSinceEpoch(strike.occurredAt) <=
          toMillisecondsSinceEpoch(lifted.occurredAt)
      )
        return { kind: 'lifted' };

      const strikes = daoMechBudgetStrikes.append({
        tree,
        reach,
        strike,
        window,
      });
      const settled = {
        kind: 'counted',
        count: strikes.length,
        window,
      } as const;
      const there = daoMechQuarantineOrder.get.one({ place, reach });
      const isThird = strikes.length >= MECH_BUILTIN_LIMITS.strikes.strikes;
      const quarantine = ((): Extract<
        MechStrikeSettled,
        { kind: 'counted' }
      >['quarantine'] => {
        if (there?.order && isGroundOf({ order: there.order, strike }))
          return {
            by: 'this',
            order: there.order,
            marker: { kind: 'written', path: there.path },
          };
        if (there) return { by: 'earlier' };
        if (!isThird) return null;

        // one that waits in ram for its disk is that same quarantine, tried once more
        const waits = daoMechQuarantineOrder.get.one({
          place: { kind: 'unwritten', runtime: dir },
          reach,
        });
        const order =
          waits?.order ??
          new MechQuarantineOrder({
            ...reach,
            tree,
            set: { occurredAt: now, by: strikes.at(-1)?.by ?? strike.by },
            grounds: { strikes },
            liftedBefore: lifted,
          });
        const marker = setMechQuarantineMarkerWithinLock({ order }, context);
        return { by: 'this', order, marker };
      })();

      if (trigg !== 'call' || strike.kind === 'box')
        setMarkOfStrike({
          place: { tree, runtime: dir },
          ...reach,
          strike,
          now,
        });
      return { ...settled, quarantine };
    },
  );
};

/** does that quarantine rest on this very strike? then this is a second try at what the first may not have told */
const isGroundOf = (input: {
  order: MechQuarantineOrder;
  strike: MechBudgetStrike;
}): boolean =>
  'strikes' in input.order.grounds &&
  input.order.grounds.strikes.some(
    ({ record }) => record === input.strike.record,
  );

/** the new one is there before the older goes, so a crash between the two tells one twice, and none never */
const setMarkOfStrike = (input: {
  place: { tree: string; runtime: string };
  skill: string;
  trigg: string;
  clone: string | null;
  strike: MechBudgetStrike;
  now: IsoTimeStamp;
}): void => {
  const { place, skill, trigg, clone, strike } = input;
  const older = daoMechNotice.get
    .all({ place })
    .flatMap((found) =>
      found.notice.kind === 'struck' &&
      found.notice.skill === skill &&
      found.notice.trigg === trigg
        ? [{ path: found.path, ...found.notice }]
        : [],
    );
  const untold = older
    .flatMap((one) => one.invocations)
    .filter((one) => one !== strike.record);
  const { path } = daoMechNotice.set({
    place,
    notice: {
      kind: 'struck',
      occurredAt: input.now,
      skill,
      trigg,
      invocations: [...new Set(untold), strike.record],
      clones: [...new Set([...older.flatMap((one) => one.clones), clone])],
    },
  });
  for (const one of older) if (one.path !== path) daoMechNotice.del(one);
};
