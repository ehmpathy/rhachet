import { UnexpectedCodePathError } from 'helpful-errors';

import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';

/** no loop outlives this, whatever became of the test that began it */
const LOOP_SECONDS = 180;

/** the first two cpus that this process may use, of a list as `0-3,8` */
const getTwoCpus = (): string => {
  const status = readFileSync('/proc/self/status', 'utf8');
  const [, list = ''] = /^Cpus_allowed_list:\s*(\S+)$/m.exec(status) ?? [];
  const all = list.split(',').flatMap((part) => {
    const [first = '', last = first] = part.split('-');
    const count = Number(last) - Number(first) + 1;
    return Array.from({ length: count }, (_, n) => Number(first) + n);
  });
  if (all.length === 0)
    throw new UnexpectedCodePathError('no cpu is known here', { list });
  return all.slice(0, 2).join(',');
};

/**
 * .what = two cpus with twice the work they can do, till `end`
 * .why = a skill that is kept to those two is on a box loaded past its cores, and the rest of the real box is
 *   left in peace, whoever else is at work there
 */
export const genCpusBusy = (): { cpus: string; end: () => void } => {
  const cpus = getTwoCpus();
  const loop = `until [ "$SECONDS" -gt ${LOOP_SECONDS} ]; do :; done`;
  const loops = Array.from({ length: 4 }, () =>
    spawn('taskset', ['-c', cpus, 'bash', '-c', loop], { stdio: 'ignore' }),
  );
  return {
    cpus,
    end: () => {
      for (const one of loops) one.kill('SIGKILL');
    },
  };
};
