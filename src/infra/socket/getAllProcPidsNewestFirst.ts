import { getOneProcStartTicks } from '@src/infra/proc/getOneProcStartTicks';

import { readdirSync } from 'node:fs';

/**
 * .what = every pid on the host but our own, ordered by start time, newest first
 * .why = a socket scan looks for a caller, and a caller is most often a process that just
 *   started, so newest-first ends the scan within a few pids. the pid number is no age: once the
 *   pid space wraps, an old process can have a higher pid than a new one (measured 2026-10-23:
 *   live pids up to 4.1M beside a fresh peer at 1.05M, 381 pids deep by pid order)
 */
export const getAllProcPidsNewestFirst = (): number[] =>
  readdirSync('/proc')
    .filter((name) => /^\d+$/.test(name))
    .flatMap((name) => {
      const pid = parseInt(name, 10);
      if (pid === process.pid) return [];
      const startTicks = getOneProcStartTicks({ pid });
      return startTicks === null ? [] : [{ pid, startTicks }];
    })
    .sort((a, b) => b.startTicks - a.startTicks)
    .flatMap((one) => [one.pid]);
