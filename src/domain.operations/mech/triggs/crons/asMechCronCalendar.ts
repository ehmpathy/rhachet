import { type IsoDuration, toMilliseconds } from 'iso-time';

/** each step that a calendar of systemd's can say, the largest first, from a monday at midnight, utc */
const STEPS: { step: IsoDuration; calendar: string }[] = [
  { step: 'P1W', calendar: 'Mon *-*-* 00:00:00 UTC' },
  { step: 'P1D', calendar: '*-*-* 00:00:00 UTC' },
  ...([12, 8, 6, 4, 3, 2] as const).flatMap((hours) => [
    {
      step: `PT${hours}H` as const,
      calendar: `*-*-* 00/${hours}:00:00 UTC`,
    },
  ]),
  { step: 'PT1H', calendar: '*-*-* *:00:00 UTC' },
  ...([30, 20, 15, 12, 10, 6, 5, 4, 3, 2] as const).flatMap((minutes) => [
    {
      step: `PT${minutes}M` as const,
      calendar: `*-*-* *:00/${minutes}:00 UTC`,
    },
  ]),
];

/** a period is whole minutes, so this one always fits */
const STEP_LAST = {
  step: 'PT1M',
  calendar: '*-*-* *:*:00 UTC',
} as const;

/**
 * .what = a cron's period → when its timer is to wake: the largest step of a calendar that is at each of its ticks
 * .why = systemd catches up after a sleep by a calendar alone, and a calendar can't say each 5 hours. so such a
 *   timer wakes each hour, and a wake with no new tick ends (F144)
 */
export const asMechCronCalendar = (input: {
  period: IsoDuration;
}): { step: IsoDuration; calendar: string } =>
  STEPS.find(
    ({ step }) => toMilliseconds(input.period) % toMilliseconds(step) === 0,
  ) ?? STEP_LAST;
