import { readFileSync } from 'node:fs';
import { isSkippableProcError } from './isSkippableProcError';

/**
 * .what = when a process started, in clock ticks since boot (`/proc/<pid>/stat` field 22)
 * .why = a pid is given to another process in time, so the pid and this together are what name one.
 *   it is the sort key of a newest-first scan too; null when the process is gone or unreadable
 * .note = the command name (field 2) is parenthesized and may have spaces or a `)` in it, so the
 *   fields are read after its LAST `)`, where field 3 sits at offset 0 and field 22 at 19
 */
export const getOneProcStartTicks = (input: { pid: number }): number | null => {
  const stat = (() => {
    try {
      return readFileSync(`/proc/${input.pid}/stat`, 'utf8');
    } catch (error) {
      if (isSkippableProcError(error)) return null;
      throw error;
    }
  })();
  if (stat === null) return null;
  const ticks = stat.slice(stat.lastIndexOf(')') + 2).split(' ')[19];
  return ticks === undefined ? null : Number(ticks);
};
