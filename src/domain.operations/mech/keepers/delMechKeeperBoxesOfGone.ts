import { MalfunctionError } from 'helpful-errors';

import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechBoxRef } from '@src/domain.objects/mech/MechBoxRef';
import type {
  MechKeeperEngine,
  MechKeeperEngineKept,
} from '@src/domain.objects/mech/MechKeeperEngine';
import { MECH_BUDGETS_FORM } from '@src/domain.operations/mech/budget/asMechBudgetsText';
import { asMechCachePath } from '@src/domain.operations/mech/budget/asMechCachePath';
import { getAllMechSlicesCompiled } from '@src/domain.operations/mech/budget/getAllMechSlicesCompiled';
import type { MechTreeDir } from '@src/domain.operations/mech/invocation/genMechTreeDir';
import { getAllMechTreesFound } from '@src/domain.operations/mech/invocation/getAllMechTreesFound';
import { isMechTreeGone } from '@src/domain.operations/mech/invocation/isMechTreeGone';
import { withMechSliceLock } from '@src/domain.operations/mech/sum/withMechSliceLock';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { execSystemctlUser } from '@src/infra/systemd/execSystemctlUser';
import { getOneSystemdUserDir } from '@src/infra/systemd/getOneSystemdUserDir';
import { asFieldsOfTsvLine } from '@src/infra/tsv/asFieldsOfTsvLine';

import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { asMechNodeOfSlice } from './asMechNodeOfSlice';
import type { ContextMechKeeper } from './genContextMechKeeper';
import { setMechKeeperBoxEmptiedWithinLock } from './setMechKeeperBoxEmptiedWithinLock';
import { setMechKeeperBoxOpenWithinLock } from './setMechKeeperBoxOpenWithinLock';

/**
 * .what = a keeper's box that no keeper has any more, by its slice and the worktree it was of
 */
export interface MechBoxOfGone {
  tree: string;
  slice: string;
}

/**
 * .what = the same, where its files are let be for the next init. all in it is ended either way
 */
export interface MechBoxOfGoneLeft extends MechBoxOfGone {
  /**
   * `kept`: an engine has what names this box yet, and `cures` ends each. `mute`: an engine there gave no
   * answer, so that isn't known. `fault`: systemd, or a peer with its lock, was past the wait
   */
  why: 'kept' | 'mute' | 'fault';
  kept: MechKeeperEngineKept[];
  faults: string[];
}

/**
 * .what = end what a keeper left up whose role or worktree is gone, and take its box's files away
 * .why = no one is left to call it, so it would be up till a reboot, and an engine would start it after that
 *   too, with no caps
 *
 * .note = each is masked first. its mask and its drop-in stay for as long as an engine has aught that names
 *   it: that engine would have the slice made anew, uncapped. the engines are asked once, for all of them
 * .note = of this worktree, a box is gone where its flat file, just compiled, has it no more. what a fault
 *   hides keeps its last line there, so a role that can't be read for now loses naught (F230)
 * .note = `among: 'trees'` leaves this worktree's own alone, as amid a rebase, which takes files away for a
 *   while. each of those that would be gone else is in `spared`
 * .note = no fault of one is ever thrown: an init calls this
 */
export const delMechKeeperBoxesOfGone = async (
  input: { among: 'trees' | 'trees-and-roles' },
  context: Pick<ContextMechKeeper, 'tree' | 'root' | 'path'> & {
    engines: Pick<MechKeeperEngine, 'getAllKeptOfBoxes'>[];
  },
): Promise<{
  gone: MechBoxOfGone[];
  left: MechBoxOfGoneLeft[];
  spared: MechBoxOfGone[];
}> => {
  const all = getAllFound(context);
  const isSpared = (tree: MechTreeDir): boolean =>
    input.among === 'trees' && tree.tree8 === context.tree.tree8;
  const found = all.filter(({ tree }) => !isSpared(tree));
  const spared = all
    .filter(({ tree }) => isSpared(tree))
    .flatMap(({ box, tree }) => [{ tree: tree.tree, slice: box.slice }]);
  if (found.length === 0) return { gone: [], left: [], spared };

  // end what is up in each, and keep it down
  const faultsOf: Record<string, string[]> = {};
  for (const { box, tree } of found)
    faultsOf[box.slice] = await withMechSliceLock(
      { slice: box.slice, tree },
      async () =>
        (await setMechKeeperBoxEmptiedWithinLock({ box }, context)).faults,
    ).catch(asFaults);

  // does an engine have aught of them yet?
  const boxes = Array.from(found, ({ box }) => box);
  const answers = await Promise.all(
    Array.from(context.engines, (engine) =>
      engine.getAllKeptOfBoxes({ boxes }),
    ),
  );
  const isMute = answers.includes(null);
  const keptOfAll = answers.flatMap((one) => one ?? []);

  // then its files, where naught needs them
  const gone: MechBoxOfGone[] = [];
  const left: MechBoxOfGoneLeft[] = [];
  for (const { box, tree, isGone } of found) {
    const { slice } = box;
    const of = { tree: tree.tree, slice };
    const kept = keptOfAll.filter((one) => one.box?.slice === slice);
    const faults = faultsOf[slice] ?? [];
    if (faults.length > 0 || kept.length > 0 || isMute) {
      const why =
        faults.length > 0 ? 'fault' : kept.length > 0 ? 'kept' : 'mute';
      left.push({ ...of, why, kept, faults });
      continue;
    }
    const faultsOfFiles = await withMechSliceLock({ slice, tree }, async () => {
      // it may have a keeper again by now, whose first call opens it, by its own caps
      if (!isGone()) return [];
      await setMechKeeperBoxOpenWithinLock({ slice }, context);
      rmSync(join(getOneSystemdUserDir(), `${slice}.d`), {
        recursive: true,
        force: true,
      });
      return [];
    }).catch(asFaults);
    if (faultsOfFiles.length === 0) gone.push(of);
    if (faultsOfFiles.length > 0)
      left.push({ ...of, why: 'fault', kept: [], faults: faultsOfFiles });
  }

  // systemd that doesn't read this now does so at its next reload, and each of these is down by then
  if (gone.length > 0)
    await execSystemctlUser({
      args: ['daemon-reload'],
      path: context.path,
      wait: MECH_BUILTIN_LIMITS.box.unitWait,
    }).catch(asFaults);
  return { gone, left, spared };
};

/**
 * .what = each box with a drop-in whose keeper is gone
 */
const getAllFound = (
  context: Pick<ContextMechKeeper, 'tree'>,
): { box: MechBoxRef; tree: MechTreeDir; isGone: () => boolean }[] => {
  const own = context.tree;
  const isOwnGone = (slice: string): boolean => {
    // one that isn't there, or is of another form, says naught of whom it has
    const path = asMechCachePath({ gitroot: own.tree, of: 'budgets' });
    const [word, form] = asFieldsOfTsvLine({
      line: (getFileContentOrNull({ path }) ?? '').split('\n')[0] ?? '',
    });
    if (word !== 'v' || form !== String(MECH_BUDGETS_FORM)) return false;
    const { boxes } = getAllMechSlicesCompiled({ gitroot: own.tree });
    return !boxes.some((one) => one.slice === slice);
  };
  return getAllMechTreesFound().flatMap(({ tree, tree8, dir, boxes }) => {
    const isOwn = tree8 === own.tree8;
    const isGoneOf = (slice: string): boolean =>
      isOwn ? isOwnGone(slice) : isMechTreeGone({ tree });
    return boxes.filter(isGoneOf).flatMap((slice) => [
      {
        box: { slice, node: asMechNodeOfSlice({ slice }) },

        // a gone one with no dir has no one at work in it, so its lock is had in ours, and leaves no dir
        tree: { tree, tree8, dir: dir ?? own.dir },
        isGone: () => isGoneOf(slice),
      },
    ]);
  });
};

const asFaults = (error: unknown): string[] => {
  if (!(error instanceof MalfunctionError)) throw error;
  return [error.message.split('\n')[0] ?? ''];
};
