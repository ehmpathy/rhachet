import { ConstraintError } from 'helpful-errors';

import { asLocalDayStamp } from '@src/domain.operations/clone/asLocalDayStamp';

/**
 * .what = the oldest local day the ttl keeps, as `YYYY-MM-DD`
 * .why = a day file is expired when its day sorts before this; `ttlDays = 3` keeps today and the two before
 *
 * .note = PURE — the date is an input. the day is local, the same zone `getCloneSayDebugLogPath` names files in
 * .note = enforces the invariant "today is never expired": the cutoff is `today − (ttl − 1)`, so it can
 *   sit past today only when `ttlDays < 1`. that is a caller defect, never a runtime state, so it fails
 *   fast here rather than let a bad constant delete the log a say is about to append to
 * .note = an invalid `at` fails fast too: its day reads `NaN-NaN-NaN`, which every real day sorts before,
 *   so the prune would delete every log
 */
export const getCloneSayDebugLogDayCutoff = (input: {
  at: Date;
  ttlDays: number;
}): string => {
  // refuse a ttl that would expire today
  if (!Number.isInteger(input.ttlDays) || input.ttlDays < 1)
    throw new ConstraintError('ttlDays must be an integer of 1 or more', {
      ttlDays: input.ttlDays,
      hint: 'a ttl of 1 keeps only today; 3 keeps today and the two days before',
    });

  // refuse a date that names no day, since its cutoff would sort after every real day
  if (Number.isNaN(input.at.getTime()))
    throw new ConstraintError('at must be a valid date', {
      at: String(input.at),
      hint: 'pass the Date the log is written under, e.g. new Date()',
    });

  const oldest = new Date(
    input.at.getFullYear(),
    input.at.getMonth(),
    input.at.getDate() - (input.ttlDays - 1),
  );
  // refuse a ttl so large the date overflows, since its day reads `NaN-NaN-NaN` and sorts after every real day
  if (Number.isNaN(oldest.getTime()))
    throw new ConstraintError('ttlDays is out of range', {
      ttlDays: input.ttlDays,
      hint: 'a ttl names a count of days; 3 keeps today and the two days before',
    });

  return asLocalDayStamp({ at: oldest });
};
