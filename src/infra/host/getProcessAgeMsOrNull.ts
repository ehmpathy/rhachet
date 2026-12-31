import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';

import { getHostUptimeMsOrNull } from './getHostUptimeMsOrNull';

/** linux counts a process's start in hundredths of a second, on each cpu that node runs on */
const MS_PER_TICK = 10;

/**
 * .what = how long a process has been alive, in ms; null where it is gone, or the box has no `/proc`
 * .why = a pid is used again once its process ends, so a pid alone doesn't say that it is still the same one
 */
export const getProcessAgeMsOrNull = (input: {
  pid: number;
}): number | null => {
  const uptimeMs = getHostUptimeMsOrNull();
  const text = getFileContentOrNull({ path: `/proc/${input.pid}/stat` });
  if (uptimeMs === null || text === null) return null;

  // a program's name may have spaces and brackets, so the fields are counted from its last bracket on
  const fields = text.slice(text.lastIndexOf(')') + 2).split(' ');
  const ticks = Number(fields[19]);
  return Number.isFinite(ticks) ? uptimeMs - ticks * MS_PER_TICK : null;
};
