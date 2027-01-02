import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';

/**
 * .what = how long ago this box booted, in ms, the time it slept included; null on a box with no `/proc`
 * .why = a program that marks a moment by this clock is right whatever anyone sets the date to
 */
export const getHostUptimeMsOrNull = (): number | null => {
  const text = getFileContentOrNull({ path: '/proc/uptime' });
  const [, seconds] = /^(\d+(?:\.\d+)?) /.exec(text ?? '') ?? [];
  return seconds === undefined ? null : Math.round(Number(seconds) * 1000);
};
