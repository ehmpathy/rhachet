import { type IsoDuration, toMilliseconds } from 'iso-time';

import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import { asMechCronPeriod } from '@src/domain.operations/mech/triggs/crons/asMechCronPeriod';
import { asIsoDurationOfMs } from '@src/infra/time/asIsoDurationOfMs';

/**
 * .what = the span within which three strikes quarantine a skill on a trigg: an hour, or three ticks of a
 *   cron where those take longer
 * .why = a cron that runs once a day would never have three in an hour, however often it breaks its budget
 *
 * .note = it goes from the first of the three to the last, never back from now
 * .note = a whole count of weeks or of days is said as one, `P3W`, since a person is told it
 */
export const asMechBudgetStrikeWindow = (input: {
  trigg: string;
}): IsoDuration => {
  const { strikeWindow, strikeWindowTicks } = MECH_BUILTIN_LIMITS.strikes;
  const [scheme, duration = ''] = input.trigg.split('://');
  if (scheme !== 'cron') return strikeWindow;
  const { period } = asMechCronPeriod({ duration });
  if (!period) return strikeWindow;
  const ticks = toMilliseconds(period) * strikeWindowTicks;
  if (ticks <= toMilliseconds(strikeWindow)) return strikeWindow;
  if (ticks % toMilliseconds('P1W') === 0)
    return `P${ticks / toMilliseconds('P1W')}W` as const;
  if (ticks % toMilliseconds('P1D') === 0)
    return `P${ticks / toMilliseconds('P1D')}D` as const;
  return asIsoDurationOfMs({ ms: ticks });
};
