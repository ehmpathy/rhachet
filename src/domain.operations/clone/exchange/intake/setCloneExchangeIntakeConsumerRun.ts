import { type IsoDuration, toMilliseconds } from 'iso-time';

import type { CloneExchangeIntakeRecord } from '@src/domain.objects/CloneExchangeIntakeRecord';
import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';

import { spawn } from 'node:child_process';
import { relative } from 'node:path';
import { asCloneExchangeIntakeJsonl } from './asCloneExchangeIntakeJsonl';

/** how long a consumer gets between TERM and KILL, once its timeout passes */
const KILL_AFTER_MS = 1_000;

/** how many chars from the end of a consumer's stderr the stop keeps to show */
const STDERR_KEPT_CHARS = 2_000;

/**
 * .what = run one consumer over the records past its cursor, and report how it ended
 * .why = exit 0 is the absorb: a consumer handles no cursor by hand, and any other exit absorbs naught,
 *   so the same records come back at the next stop. the caller moves the cursor on `absorbed`
 *
 * .note = the records go on stdin, one json per line, oldest first
 * .note = env carries `RHACHET_INTAKE_CONSUMER` (the slug) and `RHACHET_INTAKE_DIR` (the intake dir,
 *   relative to the repo)
 * .note = a consumer past its timeout is sent TERM to its whole process group, then KILL after
 *   `KILL_AFTER_MS`; a consumer that ignores TERM, or leaves a child behind, never blocks the stop
 * .note = the consumer is detached, in its own group, and only this process ends that group: if the
 *   owner dies first (claude ends the stop at its own timeout, or the dispatcher is killed), the group
 *   stays alive with no one left to end it. a consumer must bound its own life
 * .note = a fault of the run itself (a spawn that failed, a stdin write that broke for a cause other
 *   than an early exit, a kill that failed for a cause other than a group already ended) is carried as
 *   `cause`, so the stop names it, never "exited null"
 */
export const setCloneExchangeIntakeConsumerRun = async (input: {
  repoPath: string;
  intakeDir: string;
  consumer: { slug: string; command: string; timeout: IsoDuration };
  records: CloneExchangeIntakeRecord[];
}): Promise<{
  status: 'absorbed' | 'failed' | 'timeout';
  code: number | null;
  cause: string | null;
  stderr: string;
}> => {
  // .note = deliberate mutation: the callbacks below are the only parties that learn of a timeout,
  //   a fault of the run, or a byte of the consumer's stderr, and each writes one local the result reads
  let isTimeout = false;
  let cause: string | null = null;
  let stderr = '';
  const timeoutMs = toMilliseconds(input.consumer.timeout);

  // start the consumer in its own process group, so a timeout reaches its children too
  const child = spawn('bash', ['-c', input.consumer.command], {
    cwd: input.repoPath,
    env: {
      ...process.env,
      RHACHET_INTAKE_CONSUMER: input.consumer.slug,
      RHACHET_INTAKE_DIR: relative(input.repoPath, input.intakeDir),
    },
    stdio: ['pipe', 'ignore', 'pipe'],
    detached: true,
  });

  // keep the tail of what it said on stderr, bounded, so the stop can show why it failed
  child.stderr.on('data', (chunk: Buffer) => {
    stderr = `${stderr}${chunk.toString('utf8')}`.slice(-STDERR_KEPT_CHARS);
  });

  // hand it the records; a consumer that exits before it reads them ends the pipe (EPIPE), which is its
  // own exit to report, while any other fault of the pipe is ours to name
  child.stdin.on('error', (error) => {
    if (asErrnoCode({ error }) !== 'EPIPE') cause = `stdin: ${error.message}`;
  });
  child.stdin.end(asCloneExchangeIntakeJsonl({ values: input.records }));

  // wait for its exit, or its timeout
  const killGroup = (signal: NodeJS.Signals): void => {
    try {
      process.kill(-child.pid!, signal);
    } catch (error) {
      // a group that already ended is the expected case; any other fault is named
      if (asErrnoCode({ error }) !== 'ESRCH')
        cause = `kill ${signal}: ${error instanceof Error ? error.message : String(error)}`;
    }
  };
  const timerTerm = setTimeout(() => {
    isTimeout = true;
    killGroup('SIGTERM');
  }, timeoutMs);
  const timerKill = setTimeout(
    () => killGroup('SIGKILL'),
    timeoutMs + KILL_AFTER_MS,
  );
  const code = await new Promise<number | null>((done) => {
    child.on('error', (error) => {
      cause = `spawn: ${error.message}`;
      done(null);
    });
    child.on('close', (exitCode) => done(exitCode));
  });
  clearTimeout(timerTerm);
  clearTimeout(timerKill);

  // past its timeout
  if (isTimeout) return { status: 'timeout', code: null, cause, stderr };

  // any exit but 0 absorbs naught
  if (code !== 0) return { status: 'failed', code, cause, stderr };

  // a fault of the run itself means the consumer may never have read what it was handed, so a clean exit
  // absorbs naught: the same records come back at the next stop, and the fault is named
  if (cause) return { status: 'failed', code, cause, stderr };

  // exit 0, and the records reached it whole: the consumer absorbed what it was handed
  return { status: 'absorbed', code: 0, cause: null, stderr };
};
