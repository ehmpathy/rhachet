/**
 * .what = the whole cpu seconds of a count of kernel clock ticks
 * .why = `/proc/<pid>/stat` reports utime + stime in ticks; the census reports seconds
 *
 * .note = linux fixes USER_HZ at 100 ticks a second for /proc, whatever the kernel's own HZ
 */
export const asCpuSecondsOfClockTicks = (input: { ticks: number }): number =>
  Math.floor(input.ticks / 100);
