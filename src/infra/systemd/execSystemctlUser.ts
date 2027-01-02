import { MalfunctionError } from 'helpful-errors';
import { type IsoDuration, toMilliseconds } from 'iso-time';

import { spawn } from 'node:child_process';

/**
 * .what = one call to this person's own systemd → what it printed
 * .why = all that we ask of systemd goes by here, so no call of ours is ever waited on for longer than its
 *   caller has time for (F229)
 *
 * .note = `path` is the `PATH` it is found on. it is an input, since the one a skill has leads to a
 *   stand-in that refuses
 * .note = one that says no, that is late, or that isn't there is a MalfunctionError with its own words. one
 *   that is late may still be done later: systemd has the ask by then
 */
export const execSystemctlUser = async (input: {
  args: string[];
  path: string;
  wait: IsoDuration;
}): Promise<{ stdout: string }> => {
  const asked = `systemctl --user ${input.args.join(' ')}`;
  const child = spawn('systemctl', ['--user', ...input.args], {
    env: { ...process.env, PATH: input.path },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const printed: Record<'stdout' | 'stderr', Buffer[]> = {
    stdout: [],
    stderr: [],
  };
  child.stdout.on('data', (part: Buffer) => printed.stdout.push(part));
  child.stderr.on('data', (part: Buffer) => printed.stderr.push(part));

  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<{ how: 'late' }>((done) => {
    timer = setTimeout(() => done({ how: 'late' }), toMilliseconds(input.wait));
  });
  const over = new Promise<
    { how: 'over'; code: number | null } | { how: 'unstarted'; cause: Error }
  >((done) => {
    child.once('error', (cause) => done({ how: 'unstarted', cause }));
    child.once('close', (code) => done({ how: 'over', code }));
  });
  const end = await Promise.race([over, late]);
  clearTimeout(timer);

  if (end.how === 'late') {
    child.kill('SIGKILL');

    // a child of its own may have our pipes still, and must not keep this process up
    child.stdout.destroy();
    child.stderr.destroy();
    return MalfunctionError.throw('systemd gave no answer in time', {
      asked,
      wait: input.wait,
      hint: 'try again: it may be busy, or have done it since',
    });
  }
  if (end.how === 'unstarted')
    return MalfunctionError.throw('systemctl did not start', {
      asked,
      hint: 'see that this box has systemd, and `systemctl` on this PATH',
      cause: end.cause,
    });
  const stderr = Buffer.concat(printed.stderr).toString('utf8').trim();
  if (end.code !== 0)
    return MalfunctionError.throw('systemd said no', {
      asked,
      code: end.code,
      stderr,
      hint: 'its stderr has the cause; `asked` is the command, to run by hand',
    });
  return { stdout: Buffer.concat(printed.stdout).toString('utf8') };
};
