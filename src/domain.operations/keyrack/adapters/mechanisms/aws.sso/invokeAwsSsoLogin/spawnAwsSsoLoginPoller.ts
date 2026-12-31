import { type ChildProcess, spawn } from 'node:child_process';
import { closeSync, constants, openSync, rmSync } from 'node:fs';
import { asAwsSsoLoginArgv } from './asAwsSsoLoginArgv';
import { AWS_SSO_LOGIN_POLLER_SUPERVISOR } from './awsSsoLoginPollerSupervisor';

/**
 * .what = spawn the aws cli poller, detached, with its output in a log file
 * .why = the poller must outlive a keyrack process that does not wait (F9):
 *        - `detached` puts it in its own session, so a caller's process-group reap misses it
 *        - its output goes to a FILE, never a pipe: a pipe loses its reader when keyrack exits,
 *          and the cli's final write would die on SIGPIPE before the token lands
 *        - it runs under a supervisor that stops it at `boundMs`, so a poller no caller waits on
 *          still ends by itself, at most the life of the code it waits on
 */
export const spawnAwsSsoLoginPoller = async (input: {
  profileName: string;
  configFile: string | null;
  logPath: string;
  flow: 'browser' | 'device-code';
  boundMs: number;
}): Promise<
  { child: ChildProcess; pid: number } | { child: null; error: Error }
> => {
  const argv = asAwsSsoLoginArgv({
    profileName: input.profileName,
    flow: input.flow,
  });

  // spawn with the log file as both output streams
  // .note = a synchronous fault (a full disk, a bad temp dir, EINVAL, a path another user holds)
  //         returns as a spawn fault, so the caller releases its claim on every path; the fd is
  //         closed on every path too
  // .note = deliberate mutation: the fd and the child are each set once, inside the guard
  let logFd: number | null = null;
  let child: ChildProcess;
  try {
    // the log path is computable, and on a box with no XDG_RUNTIME_DIR it sits in a shared tmp
    // dir: drop the prior log, then create a fresh one exclusively and never through a symlink,
    // so a file another user planted there is never written through or truncated
    rmSync(input.logPath, { force: true });
    logFd = openSync(
      input.logPath,
      constants.O_WRONLY |
        constants.O_CREAT |
        constants.O_EXCL |
        constants.O_NOFOLLOW,
      0o600,
    );
    child = spawn(
      process.execPath,
      ['-e', AWS_SSO_LOGIN_POLLER_SUPERVISOR, String(input.boundMs), ...argv],
      {
        detached: true,
        stdio: ['ignore', logFd, logFd],
        env: input.configFile
          ? { ...process.env, AWS_CONFIG_FILE: input.configFile }
          : process.env,
      },
    );
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    return { child: null, error };
  } finally {
    if (logFd !== null) closeSync(logFd);
  }
  // .note = deliberate mutation: the listener is bound only while a spawn fault may still come
  let onSpawnFault: (error: Error) => void = () => undefined;
  const spawnFault = new Promise<Error>((resolve) => {
    onSpawnFault = resolve;
  });
  child.once('error', onSpawnFault);

  // a spawn fault leaves no pid; node emits its cause on the next tick
  if (child.pid === undefined) return { child: null, error: await spawnFault };

  // the spawn held: unbind the spawn-fault listener; the caller binds a lasting one at once
  child.off('error', onSpawnFault);
  return { child, pid: child.pid };
};
