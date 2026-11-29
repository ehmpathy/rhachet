import { MalfunctionError } from 'helpful-errors';

import { spawnSync } from 'node:child_process';
import { cpus, loadavg } from 'node:os';
import { asMechTrialMeasureOfSpawn } from './asMechTrialMeasureOfSpawn';
import {
  asMechTrialRunOfMeasure,
  type MechTrialRun,
} from './asMechTrialRunOfMeasure';

/**
 * .what = the outcome of a trial: the baseline, and each run against the line
 */
export interface MechTrialOutcome {
  baseline: { runs: number; cpu: number; wall: number };
  runs: MechTrialRun[];
}

/**
 * .what = one raw run of a command: its child cpu and its wall, both ms, and whether it was cut
 */
export type MechTrialRunOnce = (input: {
  command: string;
  payloadPath: string;
  repoPath: string;
  timeout: { milliseconds: number };
}) => { cpu: number; wall: number; isTimeout: boolean };

/**
 * .what = the bash that runs one command under a payload and prints the cpu of its children
 * .note = `times` prints two lines; the second is the children's user and sys, as `XmY.ZZZs`
 */
const TRIAL_COMMAND =
  '( env -u BASH_ENV bash -c "$1" < "$2" > /dev/null 2>&1 ); echo "rc=$?"; times';

/**
 * .what = whether a spawn error means the run was cut by its timeout, never that it could not start
 * .note = spawnSync reports a timeout as an `ETIMEDOUT` error beside the kill signal
 */
const isSpawnErrorTimeout = (input: { error: Error }): boolean =>
  'code' in input.error && input.error.code === 'ETIMEDOUT';

/**
 * .what = one run of a command in a real bash, timed
 * .why = the raw i/o of a trial; injectable, so the judgement is testable with a stand-in
 *
 * .note = a run that could not start fails loud: a measure of zero would read as under every bound,
 *   and lift a quarantine on a hook that never ran
 */
const runOnceViaBash: MechTrialRunOnce = (input) => {
  const began = performance.now();
  const result = spawnSync(
    'bash',
    ['-c', TRIAL_COMMAND, 'mech-trial', input.command, input.payloadPath],
    {
      cwd: input.repoPath,
      encoding: 'utf-8',
      timeout: input.timeout.milliseconds,
    },
  );
  const wall = Math.round(performance.now() - began);

  // a run that never started refuses the trial
  if (result.error && !isSpawnErrorTimeout({ error: result.error }))
    MalfunctionError.throw('the trial run could not start', {
      command: input.command,
      cwd: input.repoPath,
      error: result.error.message,
      hint: 'check that bash is on PATH and the repo dir exists; the quarantine stays in place',
    });
  return {
    ...asMechTrialMeasureOfSpawn({
      stdout: result.stdout ?? null,
      signal: result.signal ?? null,
    }),
    wall,
  };
};

/**
 * .what = whether the box has no free core now
 */
const isBoxLoadedNow = (): boolean => (loadavg()[0] ?? 0) >= cpus().length;

/**
 * .what = the median of a list of numbers, 0 where empty
 */
const asMedianOf = (input: { values: number[] }): number => {
  const sorted = [...input.values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
};

/**
 * .what = the command with its file named by /dev/null: the same interpreter start, no hook body
 * .why = the baseline must cost what the harness and the hook's own interpreter cost, so the net of
 *   each run is the hook alone (`bash ./x.sh` → `bash /dev/null`); a command with no file keeps `:`
 */
const asBaselineCommandOf = (input: { command: string }): string => {
  const words = input.command.split(' ');
  const fileIndex = words.reduce(
    (found, word, index) => (index > 0 && word.includes('/') ? index : found),
    -1,
  );
  if (fileIndex < 1) return ':';
  return words
    .map((word, index) => (index === fileIndex ? '/dev/null' : word))
    .join(' ');
};

/**
 * .what = run a priced line's command N times, net of a baseline, and judge each run on its line
 * .why = a release by trial proves the cure before the line runs live again (case=7 [t2], [t3])
 *
 * .note = 5 empty runs set the baseline; its median cpu and wall are taken off each run
 * .note = a run is over on cpu past the line; on wall past the line while the box has a free core,
 *   or past 5 times the line at any load; on a timeout or a kill
 * .note = the payload is the file a run reads on stdin; /dev/null where none is named
 * .note = the runner and the load probe default to the real bash and the real box
 */
export const getOneMechTrialOutcome = (
  input: {
    command: string;
    bounds: { cpu: number | null; wall: number | null };
    runs: number;
    payloadPath: string;
    repoPath: string;
  },
  context?: { runOnce?: MechTrialRunOnce; isBoxLoaded?: () => boolean },
): MechTrialOutcome => {
  const runOnce = context?.runOnce ?? runOnceViaBash;
  const isBoxLoaded = (context?.isBoxLoaded ?? isBoxLoadedNow)();
  const where = {
    payloadPath: input.payloadPath,
    repoPath: input.repoPath,
    timeout: { milliseconds: 60_000 },
  };

  // the baseline: the harness and the interpreter, with no hook body
  const baselineCommand = asBaselineCommandOf({ command: input.command });
  const baselineRuns = Array.from({ length: 5 }, () =>
    runOnce({ ...where, command: baselineCommand }),
  );
  const baseline = {
    runs: baselineRuns.length,
    cpu: asMedianOf({ values: baselineRuns.map((run) => run.cpu) }),
    wall: asMedianOf({ values: baselineRuns.map((run) => run.wall) }),
  };

  // each run, net of the baseline, judged on its line
  const runs = Array.from(
    { length: input.runs },
    (): MechTrialRun =>
      asMechTrialRunOfMeasure({
        measured: runOnce({ ...where, command: input.command }),
        baseline,
        bounds: input.bounds,
        isBoxLoaded,
      }),
  );

  return { baseline, runs };
};
