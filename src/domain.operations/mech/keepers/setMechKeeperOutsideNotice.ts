import type { IsoTimeStamp } from 'iso-time';

import {
  daoMechNotice,
  type MechNoticesPlace,
} from '@src/access/daos/daoMechNotice';

/**
 * .what = the one notice of what a keeper has outside its box: the newest, or none once naught is
 * .why = whoever called it may be a hook, that no one reads. and one that is cured by now is told no more
 */
export const setMechKeeperOutsideNotice = (input: {
  place: MechNoticesPlace;
  skill: string;

  /** null where naught is outside */
  text: string | null;
  occurredAt: IsoTimeStamp;
}): void => {
  const { place, skill, text, occurredAt } = input;
  const older = daoMechNotice.get
    .all({ place })
    .filter(
      ({ notice }) =>
        notice.kind === 'process-outside' && notice.skill === skill,
    );
  if (older.length === 0 && !text) return;
  const path = text
    ? daoMechNotice.set({
        place,
        notice: { kind: 'process-outside', occurredAt, skill, text },
      }).path
    : null;
  for (const one of older) if (one.path !== path) daoMechNotice.del(one);
};
