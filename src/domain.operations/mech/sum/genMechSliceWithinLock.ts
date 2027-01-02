import { MalfunctionError } from 'helpful-errors';
import { sleep } from 'iso-time';

import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechBudgetKey } from '@src/domain.objects/mech/MechBudgetKey';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { setFileAtomic } from '@src/infra/setFileAtomic';
import { execSystemctlUser } from '@src/infra/systemd/execSystemctlUser';
import { getOneSystemdUserDir } from '@src/infra/systemd/getOneSystemdUserDir';

import { join } from 'node:path';
import { asMechSliceText, type MechSliceLimits } from './asMechSliceText';
import { getAllMechSliceKeysUnkept } from './getAllMechSliceKeysUnkept';

const MOUNT = '/sys/fs/cgroup';

/** how often, and how many times, the kernel is asked whether it has a figure by now: a second in all */
const LOOKS = { every: { milliseconds: 20 }, most: 50 };

/**
 * .what = `genMechSlice`, for whoever has that slice's lock already
 *
 * .note = the files are what counts, and systemd is told only of what it hasn't read. so a call that was cut
 *   short after its write is finished by the next one
 */
export const genMechSliceWithinLock = async (
  input: {
    tree: string;
    slice: string;
    words: string;
    limits: MechSliceLimits;
  },
  context: { path: string },
): Promise<{ node: string; unkept: MechBudgetKey[] }> => {
  const { slice, limits } = input;
  const ask = (args: string[]): Promise<{ stdout: string }> =>
    execSystemctlUser({
      args,
      path: context.path,
      wait: MECH_BUILTIN_LIMITS.box.unitWait,
    });

  // its drop-in, as it is to be
  const path = join(getOneSystemdUserDir(), `${slice}.d`, 'box.conf');
  const text = asMechSliceText(input);
  if (getFileContentOrNull({ path }) !== text)
    setFileAtomic({ path, content: text });

  // what systemd, and the kernel by it, have of that
  const found = await getOneSliceShown({ slice }, { ask });
  if (
    found.node !== null &&
    found.reload === 'not-due' &&
    getAllMechSliceKeysUnkept({ node: found.node, limits }).length === 0
  )
    return { node: found.node, unkept: [] };

  // a new one's files were read as it was shown. a reload takes seconds on a busy box, and a keeper's first start has
  // three slices to make
  if (found.reload === 'due' || found.node !== null)
    await ask(['daemon-reload']);
  await ask(['start', slice]);
  const { node } = await getOneSliceShown({ slice }, { ask });
  if (node === null)
    throw new MalfunctionError('a slice that started has no node', {
      slice,
      hint: `see why it is not up with: systemctl --user status ${slice}`,
    });

  // the new figures bind once the kernel has them, and that is after systemd says that it is done
  for (let looks = 1; ; looks++) {
    const unkept = getAllMechSliceKeysUnkept({ node, limits });
    if (unkept.length === 0 || looks >= LOOKS.most) return { node, unkept };
    await sleep(LOOKS.every);
  }
};

/**
 * .what = a slice as systemd has it: its node, where it is up, and whether its files changed since
 */
const getOneSliceShown = async (
  input: { slice: string },
  context: { ask: (args: string[]) => Promise<{ stdout: string }> },
): Promise<{ node: string | null; reload: 'due' | 'not-due' }> => {
  const { stdout } = await context.ask([
    'show',
    '-p',
    'ActiveState,ControlGroup,NeedDaemonReload',
    input.slice,
  ]);
  const shown = Object.fromEntries(
    stdout.split('\n').flatMap((line) => {
      const [name = '', ...rest] = line.split('=');
      return [[name, rest.join('=')]];
    }),
  );
  return {
    node:
      shown['ActiveState'] === 'active' && shown['ControlGroup']
        ? join(MOUNT, shown['ControlGroup'])
        : null,
    reload: shown['NeedDaemonReload'] === 'yes' ? 'due' : 'not-due',
  };
};
