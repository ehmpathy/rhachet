import { MalfunctionError } from 'helpful-errors';

import { spawnSync } from 'node:child_process';

/**
 * .what = run one git command in a scene repo, and fail loud where its exit is not one the scene expects
 * .why = a merge that the scene expects to stop on a conflict exits 1 (`checkout -m` exits 0); any
 *        other exit is a fault the test must show, never absorb, or a green case proves naught
 * .note = `core.editor=true` keeps a merge or a rebase from a wait on an editor
 */
export const setSceneGitRun = (input: {
  cwd: string;
  args: string[];
  exits?: number[];
}): void => {
  const made = spawnSync('git', ['-c', 'core.editor=true', ...input.args], {
    cwd: input.cwd,
    stdio: 'pipe',
  });
  const exitsExpected = input.exits ?? [0];
  const isExitExpected = exitsExpected.includes(made.status ?? -1);
  if (isExitExpected) return;
  throw new MalfunctionError('the scene git command exited where it should not', {
    args: input.args,
    status: made.status,
    stderr: made.stderr.toString(),
    hint: 'the scene must make both sides change the generated files, so git meets a conflict',
  });
};
