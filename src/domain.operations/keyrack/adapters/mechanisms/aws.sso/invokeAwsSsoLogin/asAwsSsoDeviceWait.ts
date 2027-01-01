import {
  addDuration,
  type IsoDuration,
  type IsoTimeStamp,
  toMilliseconds,
} from 'iso-time';

import type { AwsSsoDeviceLogin } from '@src/access/daos/daoAwsSsoDeviceLogin';

/**
 * .what = how long a live reader sleeps before its next look: until the next ask is due, and
 *         never less than the floor
 * .why = one ask per interval keeps a live reader under aws's rate; the floor keeps a peer's
 *        redeem, or a due ask, from a busy loop
 *
 * .note = the first ask is due one interval after the code began; each later one, one interval
 *         after the last ask
 */
export const asAwsSsoDeviceWait = (input: {
  record: Pick<AwsSsoDeviceLogin, 'askedAt' | 'startedAt' | 'interval'>;
  until: IsoTimeStamp;
  floor: IsoDuration;
}): IsoDuration => {
  const dueAt = addDuration(
    input.record.askedAt ?? input.record.startedAt,
    input.record.interval,
  );
  const untilDue = Date.parse(dueAt) - Date.parse(input.until);
  return { milliseconds: Math.max(toMilliseconds(input.floor), untilDue) };
};
