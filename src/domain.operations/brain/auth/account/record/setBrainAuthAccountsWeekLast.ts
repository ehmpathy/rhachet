import type { IsoTimeStamp } from 'iso-time';

import { BrainAuthAccountRecord } from '@src/domain.objects/BrainAuthAccountRecord';
import type { BrainAuthUsage } from '@src/domain.objects/BrainAuthUsage';
import type { BrainAuthUsageWindow } from '@src/domain.objects/BrainAuthUsageWindow';

import { setBrainAuthAccountRecordMutated } from './setBrainAuthAccountRecordMutated';

/**
 * .what = keep, per account read, the week it answered as its record's `weekLast`
 * .why = case=11 [t0] — a later read that fails still shows the last week, tagged stale; the read
 *   itself writes naught (r4), so the `get` action keeps the week after the table is read
 * .note = each record is re-read under the host mutex, so a `set` that lands between the read and
 *   this write keeps its account and lapse (r7)
 * .note = a row with no answered week, or an account with no record, writes naught
 */
export const setBrainAuthAccountsWeekLast = async (input: {
  home: string;
  brain: string;
  usages: BrainAuthUsage[];
  now: IsoTimeStamp;
}): Promise<void> => {
  // the rows that answered with a week
  const weeksRead = getAllWeeksReadFromUsages({ usages: input.usages });

  // keep each on its record, under the record's lock
  await Promise.all(
    weeksRead.map((weekRead) => setOneWeekLast({ ...input, ...weekRead })),
  );
};

type WeekRead = { email: string; week: BrainAuthUsageWindow };

/**
 * .what = per row that was read, its email and the week window it answered
 * .why = a row unread, or read with no week, has no week to keep
 */
const getAllWeeksReadFromUsages = (input: {
  usages: BrainAuthUsage[];
}): WeekRead[] =>
  input.usages.flatMap((usage) => {
    const week = getOneWeekOfUsage({ usage });
    return week ? [{ email: usage.email, week }] : [];
  });

/**
 * .what = the week window of a row that was read, or null
 * .why = only a read row's windows are fresh enough to keep
 */
const getOneWeekOfUsage = (input: {
  usage: BrainAuthUsage;
}): BrainAuthUsageWindow | null =>
  input.usage.status === 'read'
    ? (input.usage.windows.find((window) => window.slug === 'week') ?? null)
    : null;

/**
 * .what = keep one week on its account's record, re-read under the record's lock
 * .why = an account with no record writes naught; a `set` meanwhile keeps its account and lapse
 */
const setOneWeekLast = (input: {
  home: string;
  brain: string;
  now: IsoTimeStamp;
  email: string;
  week: BrainAuthUsageWindow;
}): Promise<unknown> =>
  setBrainAuthAccountRecordMutated({
    home: input.home,
    brain: input.brain,
    email: input.email,
    mutate: ({ prior }) =>
      prior
        ? new BrainAuthAccountRecord({
            ...prior,
            weekLast: { window: input.week, readAt: input.now },
          })
        : null,
  });
