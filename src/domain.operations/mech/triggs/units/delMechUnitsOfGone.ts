import { MalfunctionError } from 'helpful-errors';

import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import { asMechLackText } from '@src/domain.operations/mech/text/asMechLackText';
import { asMechTreeOfUnitText } from '@src/domain.operations/mech/tree/asMechTreeOfUnitText';
import { isMechTreeGone } from '@src/domain.operations/mech/tree/isMechTreeGone';
import { delAllSystemdUnits } from '@src/infra/systemd/delAllSystemdUnits';
import { getAllSystemdUnits } from '@src/infra/systemd/getAllSystemdUnits';

/**
 * .what = take away each cron's and sock's unit whose worktree is gone, whichever worktree this is asked in
 * .why = a removed worktree has no init of its own any more, and its timers would wake for naught for good (F317)
 *
 * .note = whose each one is, is read in it and never guessed: one that doesn't say is let be
 * .note = never a throw for what systemd does: it is `lack`, and the next init has them yet
 * .note = `context.path` is the `PATH` that systemctl is found on, with no stand-in of ours in front
 * .note = `atStep` is for a test, which has a worktree made again right there
 */
export const delMechUnitsOfGone = async (
  _input: Record<string, never>,
  context: { path: string },
  options?: { atStep?: (step: 'found') => Promise<void> },
): Promise<{ gone: string[]; lack: string | null }> => {
  const found = getAllSystemdUnits({ prefix: 'rhachet-' }).flatMap(
    ({ name, text }) => {
      const tree = asMechTreeOfUnitText({ text });
      return tree !== null && isMechTreeGone({ tree }) ? [{ name, tree }] : [];
    },
  );
  await options?.atStep?.('found');

  // a worktree may be made again at its path as the rest were read
  const names = found.flatMap(({ name, tree }) =>
    isMechTreeGone({ tree }) ? [name] : [],
  );
  try {
    const { gone } = await delAllSystemdUnits(
      { names },
      { path: context.path, wait: MECH_BUILTIN_LIMITS.box.unitWait },
    );
    return { gone, lack: null };
  } catch (error) {
    if (!(error instanceof MalfunctionError)) throw error;
    return { gone: [], lack: asMechLackText({ error }) };
  }
};
