import { type IsoTimeStamp, toMillisecondsSinceEpoch } from 'iso-time';

import {
  daoMechNotice,
  type MechNoticesPlace,
} from '@src/access/daos/daoMechNotice';

/**
 * .what = the one notice of what a keeper has outside its box: the newest, or none once naught is
 * .why = whoever called it may be a hook, that no one reads. and one that is cured by now is told no more
 *
 * .note = two calls of one keeper may end at once. so ours is there before any other is looked at, and what goes
 *   is older than what is known: whoever looks last leaves the newest alone, and none takes away a newer one
 */
export const setMechKeeperOutsideNotice = (input: {
  place: MechNoticesPlace;
  skill: string;

  /** null where naught is outside */
  text: string | null;
  occurredAt: IsoTimeStamp;
}): void => {
  const { place, skill, text, occurredAt } = input;
  if (text)
    daoMechNotice.set({
      place,
      notice: { kind: 'process-outside', occurredAt, skill, text },
    });
  const newestFirst = daoMechNotice.get
    .all({ place })
    .filter(
      ({ notice }) =>
        notice.kind === 'process-outside' && notice.skill === skill,
    )
    .sort((a, b) => asMs(b.notice) - asMs(a.notice));
  const goes = text
    ? newestFirst.slice(1)
    : newestFirst.filter(({ notice }) => asMs(notice) <= asMs({ occurredAt }));
  for (const one of goes) daoMechNotice.del(one);
};

const asMs = (of: { occurredAt: IsoTimeStamp }): number =>
  toMillisecondsSinceEpoch(of.occurredAt);
