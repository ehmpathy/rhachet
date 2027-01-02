import { type IsoDuration, toMilliseconds } from 'iso-time';

/** `/proc/uptime` has hundredths of a second, and cuts off what is past them */
const GRAIN_MS = 10;

/**
 * .what = how long ago an invocation began, where the box had been up for so long
 * .why = its gate reads that clock to the nanosecond, and `/proc/uptime` cuts it to a hundredth of a second. so one
 *   that just began would be from after now. cut alike, the later of two readings is never the lesser
 *
 * .note = `uptimeMs` is to be read after the invocation's file was, or that one may have begun in between
 */
export const getOneMechInvocationAgeMs = (input: {
  born: IsoDuration;
  uptimeMs: number;
}): number =>
  input.uptimeMs - Math.floor(toMilliseconds(input.born) / GRAIN_MS) * GRAIN_MS;
