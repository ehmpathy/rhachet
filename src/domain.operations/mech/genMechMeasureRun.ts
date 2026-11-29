import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import {
  asMechMeasureRunOfOutputs,
  type MechMeasureRun,
} from './asMechMeasureRunOfOutputs';

/**
 * .what = the shell that runs the dispatcher, then hands its own `times` to fd 3
 * .why = bash `times` names the cpu of every child the shell waited, so the cpu of the dispatcher
 *   and each rule it ran is read with no /proc and no second process
 */
const WRAP = 'bash "$1" "$2" "$3"; rc=$?; times 1>&3; exit $rc';

/**
 * .what = one run of the hook dispatcher on one payload, against one manifest
 * .why = `roles mech measure` judges a priced hook by the dispatcher the seat runs, never by a
 *   copy of its prefilter: the matcher, the fits regex and the deny text are read by bash itself
 *
 * .note = the run ledger is off and the quarantine root is empty, so a measure writes no entry,
 *   strikes no line, and no marker benches the hook it measures
 * .note = the trace file is emptied before the run, so it names this run alone
 */
export const genMechMeasureRun = (input: {
  dispatcherPath: string;
  manifestPath: string;
  event: string;
  payload: string;
  repoPath: string;
  quarantineDir: string;
  tracePath: string;
}): MechMeasureRun => {
  writeFileSync(input.tracePath, '');
  const began = process.hrtime.bigint();
  const result = spawnSync(
    'bash',
    ['-c', WRAP, '_', input.dispatcherPath, input.manifestPath, input.event],
    {
      input: input.payload,
      cwd: input.repoPath,
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe', 'pipe'],
      timeout: 120_000,
      env: {
        ...process.env,
        CLAUDE_PROJECT_DIR: input.repoPath,
        RHACHET_MECH_LEDGER: '0',
        RHACHET_QUARANTINE_DIR: input.quarantineDir,
        RHACHET_HOOKS_DISPATCH_TRACE: input.tracePath,
      },
    },
  );
  const wall = {
    milliseconds: Number(process.hrtime.bigint() - began) / 1_000_000,
  };
  return asMechMeasureRunOfOutputs({
    status: result.status,
    stderr: result.stderr ?? '',
    traceText: readFileSync(input.tracePath, 'utf-8'),
    timesText: String(result.output?.[3] ?? ''),
    wall,
  });
};
