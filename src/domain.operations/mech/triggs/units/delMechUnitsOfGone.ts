import { MalfunctionError } from 'helpful-errors';

import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import { isMechTreeGone } from '@src/domain.operations/mech/invocation/isMechTreeGone';
import { asMechTreeOfUnitText } from '@src/domain.operations/mech/sum/asMechTreeOfUnitText';
import { delAllSystemdUnits } from '@src/infra/systemd/delAllSystemdUnits';
import { getAllSystemdUnits } from '@src/infra/systemd/getAllSystemdUnits';

/**
 * .what = take away each cron's and sock's unit whose worktree is gone, whichever worktree this is asked in
 * .why = a removed worktree has no init of its own any more, and its timers would wake for naught for good (F317)
 *
 * .note = whose each one is, is read in it and never guessed: one that doesn't say is let be
 * .note = never a throw for what systemd does: it is `lack`, and the next init has them yet
 * .note = `context.path` is the `PATH` that systemctl is found on, with no stand-in of ours in front
 */
export const delMechUnitsOfGone = async (
  _input: Record<string, never>,
  context: { path: string },
): Promise<{ gone: string[]; lack: string | null }> => {
  const names = getAllSystemdUnits({ prefix: 'rhachet-' }).flatMap(
    ({ name, text }) => {
      const tree = asMechTreeOfUnitText({ text });
      return tree !== null && isMechTreeGone({ tree }) ? [name] : [];
    },
  );
  try {
    const { gone } = await delAllSystemdUnits(
      { names },
      { path: context.path, wait: MECH_BUILTIN_LIMITS.box.unitWait },
    );
    return { gone, lack: null };
  } catch (error) {
    if (!(error instanceof MalfunctionError)) throw error;
    return { gone: [], lack: error.message.split('\n')[0] ?? '' };
  }
};
