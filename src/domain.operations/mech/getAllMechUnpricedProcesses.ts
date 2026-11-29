import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = the parts of one `/proc/<pid>/stat` line a census reads, or null where unread
 * .note = the comm sits in parens and may carry spaces; every field after it splits by space,
 *   the second the ppid, the twelfth and thirteenth the utime and stime (proc(5))
 */
const asStatOfText = (input: {
  text: string;
}): { comm: string; ppid: number; ticks: number } | null => {
  const open = input.text.indexOf('(');
  const close = input.text.lastIndexOf(')');
  if (open < 0 || close < open) return null;
  const rest = input.text.slice(close + 2).split(' ');
  const ppid = Number(rest[1]);
  const utime = Number(rest[11]);
  const stime = Number(rest[12]);
  if (![ppid, utime, stime].every(Number.isInteger)) return null;
  return {
    comm: input.text.slice(open + 1, close),
    ppid,
    ticks: utime + stime,
  };
};

/**
 * .what = the text of a file, or null where it is gone (a process that just exited)
 */
const asTextOfFileOrNull = (input: { path: string }): string | null => {
  try {
    return readFileSync(input.path, 'utf-8');
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    if ('code' in error && (error.code === 'ENOENT' || error.code === 'ESRCH'))
      return null;
    throw error;
  }
};

/**
 * .what = the cgroup path of a process (`0::/user.slice/...` → `/user.slice/...`), or null
 */
const asCgroupOfProcess = (input: {
  procDir: string;
  pid: number;
}): string | null => {
  const text = asTextOfFileOrNull({
    path: join(input.procDir, `${input.pid}`, 'cgroup'),
  });
  const first = (text ?? '').split('\n')[0] ?? '';
  const path = first.replace(/^[^:]*:[^:]*:/, '');
  return path.length > 0 ? path : null;
};

/**
 * .what = every process in the seat's own cgroup that no unit runs: its comm, pid, and cpu seconds
 * .why = a loop started by hand in a shell runs in no unit, so no strike or poll can read it; the
 *   census names it, so a human sees what spends cpu with no mech.yml line to price it
 *
 * .note = the seat is the cgroup the census itself runs in (a `setsid` loop leaves the session,
 *   never the cgroup); a census that runs inside a `.service` cgroup names none
 * .note = the census's own ancestors and descendants are skipped, so it never names itself
 * .note = names only; it never stops a process. an empty list where `procDir` is absent (no linux)
 * .note = `procDir` and `selfPid` are injected, so a test reads a stand-in tree
 */
export const getAllMechUnpricedProcesses = (input: {
  procDir: string;
  selfPid: number;
}): Array<{ comm: string; pid: number; cpuS: number }> => {
  if (!existsSync(input.procDir)) return [];

  // the seat's cgroup; inside a unit, there is no seat to read
  const seat = asCgroupOfProcess({
    procDir: input.procDir,
    pid: input.selfPid,
  });
  if (seat === null || seat.includes('.service')) return [];

  // each process and its parent
  const procs = readdirSync(input.procDir)
    .filter((name) => /^\d+$/.test(name))
    .flatMap((name) => {
      const text = asTextOfFileOrNull({
        path: join(input.procDir, name, 'stat'),
      });
      const stat = text === null ? null : asStatOfText({ text });
      return stat === null ? [] : [{ pid: Number(name), stat }];
    });
  const parentByPid = Object.fromEntries(
    procs
      .filter((proc) => proc.stat.ppid > 1)
      .map((proc) => [proc.pid, proc.stat.ppid]),
  );

  // the lineage of a pid, nearest first, at most 64 deep
  const lineageOf = (pid: number, depth: number): number[] => {
    const parent = parentByPid[pid];
    if (parent === undefined || depth >= 64) return [pid];
    return [pid, ...lineageOf(parent, depth + 1)];
  };
  const ancestors = new Set(lineageOf(input.selfPid, 0));

  // the seat's processes that are neither this census nor of its line
  return procs
    .filter((proc) => !ancestors.has(proc.pid))
    .filter((proc) => !lineageOf(proc.pid, 0).includes(input.selfPid))
    .filter(
      (proc) =>
        asCgroupOfProcess({ procDir: input.procDir, pid: proc.pid }) === seat,
    )
    .sort((a, b) => a.pid - b.pid)
    .map((proc) => ({
      comm: proc.stat.comm,
      pid: proc.pid,
      cpuS: Math.floor(proc.stat.ticks / 100),
    }));
};
