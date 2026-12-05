import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';

/**
 * .what = check whether a process still runs
 * .why = the liveness test for a poller a prior keyrack process left behind
 */
export const isPidAlive = (input: { pid: number }): boolean => {
  try {
    process.kill(input.pid, 0);
    return true;
  } catch (error) {
    // ESRCH = no such process; EPERM = it lives, under another uid
    const code = asErrnoCode({ error });
    if (code === 'ESRCH') return false;
    if (code === 'EPERM') return true;
    throw error;
  }
};
