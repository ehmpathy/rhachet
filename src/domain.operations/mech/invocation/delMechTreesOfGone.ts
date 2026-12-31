import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import { delCgroupNodesPlain } from '@src/infra/cgroup/delCgroupNodesPlain';
import { getOneCgroupDelegated } from '@src/infra/cgroup/getOneCgroupDelegated';
import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';
import { getAllDirEntriesOrNone } from '@src/infra/filesystem/getAllDirEntriesOrNone';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { isFileLocked } from '@src/infra/lock/isFileLocked';
import { execSystemctlUser } from '@src/infra/systemd/execSystemctlUser';
import { getOneSystemdUserDir } from '@src/infra/systemd/getOneSystemdUserDir';

import { randomBytes } from 'node:crypto';
import { renameSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  getAllMechTreesFound,
  type MechTreeFound,
} from './getAllMechTreesFound';

/**
 * .what = a worktree that is gone, and what of it was let be, for the next init
 */
export interface MechTreeLeft {
  tree: string;
  tree8: string;

  /**
   * `invocation`: one is alive yet. `process`: one is in its nodes, as a daemon that no budget reached.
   * `box`: a keeper's box of it is there, which `delKeeperBoxesOfGone` ends first. `fault`: see `cause`
   */
  why: 'invocation' | 'process' | 'box' | 'fault';
  cause: Error | null;
}

/**
 * .what = take away what each worktree that is gone left on this box: its runtime dir, its locks with it, its
 *   nodes in the kernel, and the drop-ins of its sums' slices
 * .why = a box has many short-lived worktrees, a test suite's among them, and what they leave would heap up
 *   till a reboot, and the drop-ins past it (F317)
 *
 * .note = a worktree may be made again at its path as this goes. so its dir is renamed aside, then looked at
 *   once more, then deleted: whoever got in between has it back
 * .note = no fault of one is ever thrown: it is in `left`, and the next one is seen to. an init calls this
 * .note = `context.path` is the `PATH` that systemctl is found on, with no stand-in of ours in front
 * .note = `atStep` is for a test, which has a worktree made again right there
 */
export const delMechTreesOfGone = async (
  _input: Record<string, never>,
  context: { path: string },
  options?: { atStep?: (step: 'found' | 'aside') => Promise<void> },
): Promise<{
  gone: { tree: string; tree8: string }[];
  left: MechTreeLeft[];

  /** why systemd didn't read its files again, where it didn't: harmless, since each slice was stopped */
  unread: Error | null;
}> => {
  const gone: MechTreeFound[] = [];
  const left: MechTreeLeft[] = [];
  for (const found of getAllMechTreesFound()) {
    const { tree, tree8 } = found;
    try {
      const outcome = await delOneMechTree(found, context, options);
      if (outcome === 'gone') gone.push(found);
      if (outcome !== 'gone' && outcome !== 'there')
        left.push({ tree, tree8, why: outcome, cause: null });
    } catch (error) {
      // an init must go on, and says this one's name
      if (asErrnoCode({ error }) === null && !(error instanceof Error))
        throw error;
      left.push({ tree, tree8, why: 'fault', cause: error as Error });
    }
  }
  const unread = gone.some(({ sums }) => sums.length > 0)
    ? await askSystemd(['daemon-reload'], context).then(
        () => null,
        (error: Error) => error,
      )
    : null;
  return {
    gone: Array.from(gone, ({ tree, tree8 }) => ({ tree, tree8 })),
    left,
    unread,
  };
};

/**
 * .what = the same, for one. `there`: its worktree is, so it stays as it is
 */
const delOneMechTree = async (
  found: MechTreeFound,
  context: { path: string },
  options?: { atStep?: (step: 'found' | 'aside') => Promise<void> },
): Promise<'gone' | 'there' | 'invocation' | 'process' | 'box'> => {
  const { tree, tree8, dir } = found;
  const nodes = getAllNodesOf({ tree8 });
  const aside = [...found.aside];
  const wasGone = isGone(tree);
  if (!wasGone && aside.length === 0) return 'there';
  if (wasGone) {
    if (found.boxes.length > 0) return 'box';
    if (dir && hasInvocation(dir)) return 'invocation';
    if (nodes.some(hasProcess)) return 'process';
    await options?.atStep?.('found');

    // set it aside, then look once more: from here on no one new can get into that one
    const own = dir && setAside({ dir });
    if (own) aside.unshift(own);
    await options?.atStep?.('aside');
  }
  const isBack = !isGone(tree);
  const alive = aside.filter(hasInvocation);
  if (isBack || alive.length > 0) {
    for (const one of aside) putBack({ aside: one, tree8 });
    return isBack ? 'there' : 'invocation';
  }

  // its nodes, then what says that they are its own
  if (nodes.flatMap((node) => delCgroupNodesPlain({ node })).includes('busy')) {
    for (const one of aside) putBack({ aside: one, tree8 });
    return 'process';
  }
  if (found.sums.length > 0) {
    await askSystemd(
      ['stop', ...new Set([...found.sums, `rhachet-${tree8}.slice`])],
      context,
    );
    for (const slice of found.sums)
      rmSync(join(getOneSystemdUserDir(), `${slice}.d`), {
        recursive: true,
        force: true,
      });
  }
  for (const one of aside) rmSync(one, { recursive: true, force: true });
  return 'gone';
};

/**
 * .what = is there no worktree at that path? only the disk's own "no such" counts
 */
const isGone = (tree: string): boolean => {
  try {
    statSync(tree);
    return false;
  } catch (error) {
    return ['ENOENT', 'ENOTDIR'].includes(asErrnoCode({ error }) ?? '');
  }
};

/** the gate of each invocation has a lock on its file, for as long as that one isn't settled */
const hasInvocation = (dir: string): boolean => {
  const invocations = join(dir, 'invocations');
  return getAllDirEntriesOrNone({ dir: invocations }).some((name) =>
    isFileLocked({ path: join(invocations, name) }),
  );
};

/** where its mechs run, whether it has a keeper or had one before */
const getAllNodesOf = (input: { tree8: string }): string[] => {
  const { root } = getOneCgroupDelegated({ pid: process.pid });
  if (root === null) return [];
  return [
    join(root, 'rhachet', input.tree8),
    join(root, 'rhachet.slice', `rhachet-${input.tree8}.slice`),
  ];
};

const hasProcess = (node: string): boolean =>
  /^populated 1$/m.test(
    getFileContentOrNull({ path: join(node, 'cgroup.events') }) ?? '',
  );

/** null where a peer's init has it by now */
const setAside = (input: { dir: string }): string | null => {
  const aside = `${input.dir}.gone.${process.pid}-${randomBytes(4).toString('hex')}`;
  try {
    renameSync(input.dir, aside);
    return aside;
  } catch (error) {
    if (asErrnoCode({ error }) === 'ENOENT') return null;
    throw error;
  }
};

/**
 * .what = give it its name again. where a new one is there by then, one with none alive goes, and any other
 *   is left aside for the next init
 */
const putBack = (input: { aside: string; tree8: string }): void => {
  try {
    renameSync(input.aside, join(input.aside, '..', input.tree8));
  } catch (error) {
    const code = asErrnoCode({ error }) ?? '';
    if (code === 'ENOENT') return;
    if (!['ENOTEMPTY', 'EEXIST'].includes(code)) throw error;
    if (!hasInvocation(input.aside))
      rmSync(input.aside, { recursive: true, force: true });
  }
};

const askSystemd = async (
  args: string[],
  context: { path: string },
): Promise<void> => {
  await execSystemctlUser({
    args,
    path: context.path,
    wait: MECH_BUILTIN_LIMITS.box.unitWait,
  });
};
