import { type IsoDuration, toMilliseconds } from 'iso-time';

import { asIsoDurationOrNull } from '@src/infra/time/asIsoDurationOrNull';

/**
 * .what = each unit a period may be said in, the largest first
 */
const UNITS: {
  one: IsoDuration;
  asWords: (count: number) => IsoDuration;
}[] = [
  { one: 'P1W', asWords: (count) => `P${count}W` as const },
  { one: 'P1D', asWords: (count) => `P${count}D` as const },
  { one: 'PT1H', asWords: (count) => `PT${count}H` as const },
  { one: 'PT1M', asWords: (count) => `PT${count}M` as const },
];

/**
 * .what = the time between two ticks of a cron, as its address has it, `PT1H`; or why it is none
 * .why = a schedule has one address (`[i002]`), so one period has one way to be written: a whole
 *   number of the largest unit that fits it. `PT60M` is refused, with `PT1H` named
 */
export const asMechCronPeriod = (input: {
  duration: string;
}): { period: IsoDuration; lack: null } | { period: null; lack: string } => {
  const { duration } = input;
  const asLack = (lack: string) => ({ period: null, lack }) as const;

  // it is a duration
  const read = asIsoDurationOrNull({ value: duration });
  if (!read)
    return asLack(
      `'${duration}' is no duration. write one as 'PT20M', 'PT1H', or 'P1D'`,
    );

  // of units that are always as long
  if (/^P[^T]*[YM]/.test(duration))
    return asLack(
      `'${duration}' is no period, since a month or a year is not always as long. write it in weeks or days, as 'P4W'`,
    );

  // it is whole minutes, one at least
  const length = toMilliseconds(read);
  const unit = UNITS.find((one) => length % toMilliseconds(one.one) === 0);
  if (length === 0 || !unit)
    return asLack(
      `'${duration}' is not whole minutes, one at least. write it as 'PT20M'`,
    );

  // and written the one way
  const period = unit.asWords(length / toMilliseconds(unit.one));
  if (period !== duration)
    return asLack(
      `'${duration}' is written '${String(period)}', so each schedule has one name`,
    );
  return { period, lack: null };
};
