import { UnexpectedCodePathError } from 'helpful-errors';
import type { IsoDuration } from 'iso-time';

/**
 * .what = a count of milliseconds → a duration, as an author would write it: 3600000 → `'PT1H'`
 * .why = a figure that was counted and a limit that was written stand side by side in one message
 *
 * .note = in whole hours, else whole minutes, else seconds and a part of one
 */
export const asIsoDurationOfMs = (input: { ms: number }): IsoDuration => {
  if (!Number.isFinite(input.ms) || input.ms < 0)
    throw new UnexpectedCodePathError('no duration has such a length', input);
  const ms = Math.round(input.ms);
  if (ms > 0 && ms % 3_600_000 === 0) return `PT${ms / 3_600_000}H` as const;
  if (ms > 0 && ms % 60_000 === 0) return `PT${ms / 60_000}M` as const;
  return `PT${ms / 1000}S` as const;
};
