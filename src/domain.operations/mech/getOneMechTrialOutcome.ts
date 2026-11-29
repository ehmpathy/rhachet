import { spawnSync } from 'node:child_process';
import { cpus, loadavg } from 'node:os';

/**
 * .what = one measured run of a trial, net of the baseline
 */
export interface MechTrialRun {
  cpu: number;
  wall: number;
  over: 'cpu' | 'wall' | 'timeout' | null;
}

/**
 * .what = the outcome of a trial: the baseline, and each run against the line
 */
export interface MechTrialOutcome {
  baseline: { runs: number; cpu: number; wall: number };
  runs: MechTrialRun[];
}

/**
 * .what = the bash that runs one command under a payload and prints the cpu of its children
 * .note = `times` prints two lines; the second is the children's user and sys, as `XmY.ZZZs`
 */
const TRIAL_SCRIPT =
  '( env -u BASH_ENV bash -c "$1" < "$2" > /dev/null 2>&1 ); echo "rc=$?"; times';

/**
 * .what = the ms of a `times` field, `XmY.ZZZs`
 */
const asMsOfTimesField = (input: { field: string }): number => {
  const parts = /^(\d+)m(\d+)[.,](\d{3})s$/.exec(input.field);
  if (!parts) return 0;
  return (
    (Number(parts[1]) * 60 + Number(parts[2])) * 1000 + Number(parts[3] ?? 0)
  );
};

/**
 * .what = one run of a command: its child cpu and its wall, both ms, and its exit
 */
const runOnce = (input: {
  command: string;
  payloadPath: string;
  repoPath: string;
  timeoutMs: number;
}): { cpu: number; wall: number; isTimeout: boolean } => {
  const began = performance.now();
  const result = spawnSync(
    'bash',
    ['-c', TRIAL_SCRIPT, 'mech-trial', input.command, input.payloadPath],
    { cwd: input.repoPath, encoding: 'utf-8', timeout: input.timeoutMs },
  );
  const wall = Math.round(performance.now() - began);
  const lineOfChildren = (result.stdout ?? '').trim().split('\n').pop() ?? '';
  const [user = '', sys = ''] = lineOfChildren.split(' ');
  const rc = /rc=(\d+)/.exec(result.stdout ?? '')?.[1];
  const isTimeout =
    result.signal !== null || rc === '124' || rc === '137' || rc === '143';
  return {
    cpu: asMsOfTimesField({ field: user }) + asMsOfTimesField({ field: sys }),
    wall,
    isTimeout,
  };
};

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
 */
export const getOneMechTrialOutcome = (input: {
  command: string;
  bounds: { cpu: number | null; wall: number | null };
  runs: number;
  payloadPath: string;
  repoPath: string;
}): MechTrialOutcome => {
  const timeoutMs = 60_000;
  const context = {
    payloadPath: input.payloadPath,
    repoPath: input.repoPath,
    timeoutMs,
  };

  // the baseline: the harness and the interpreter, with no hook body
  const baselineCommand = asBaselineCommandOf({ command: input.command });
  const baselineRuns = Array.from({ length: 5 }, () =>
    runOnce({ ...context, command: baselineCommand }),
  );
  const baseline = {
    runs: baselineRuns.length,
    cpu: asMedianOf({ values: baselineRuns.map((run) => run.cpu) }),
    wall: asMedianOf({ values: baselineRuns.map((run) => run.wall) }),
  };

  // the box: a wall read past the line counts only where a core is free
  const cores = cpus().length;
  const isBoxLoaded = (loadavg()[0] ?? 0) >= cores;

  // each run, net of the baseline, judged on its line
  const runs = Array.from({ length: input.runs }, (): MechTrialRun => {
    const measured = runOnce({ ...context, command: input.command });
    const cpu = Math.max(0, measured.cpu - baseline.cpu);
    const wall = Math.max(0, measured.wall - baseline.wall);
    if (measured.isTimeout) return { cpu, wall, over: 'timeout' };
    if (input.bounds.cpu !== null && cpu > input.bounds.cpu)
      return { cpu, wall, over: 'cpu' };
    const isWallOver =
      input.bounds.wall !== null &&
      (wall > 5 * input.bounds.wall ||
        (wall > input.bounds.wall && !isBoxLoaded));
    return { cpu, wall, over: isWallOver ? 'wall' : null };
  });

  return { baseline, runs };
};
