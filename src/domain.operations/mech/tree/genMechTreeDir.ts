import { asMechTreeHash } from '@src/domain.operations/mech/budget/asMechTreeHash';
import { getFileStatOrNull } from '@src/infra/filesystem/getFileStatOrNull';
import { setFileDurable } from '@src/infra/filesystem/setFileDurable';
import { getOneUserRuntimeDir } from '@src/infra/host/getOneUserRuntimeDir';

import { existsSync, mkdirSync, realpathSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = a worktree's own dir in the runtime dir: its invocations, its places, its counts, its locks
 */
export interface MechTreeDir {
  /** the worktree itself, with no link in its path */
  tree: string;

  /** the eight letters that name it, wherever a path won't fit */
  tree8: string;
  dir: string;
}

/**
 * .what = the runtime dir of one worktree, made where it isn't there; null on a box with no runtime dir
 * .why = its file `tree` says whose it is, and is written before aught else. so an init can take away the
 *   dir of a worktree that is gone, and a gate finds the flat file of any other (F317)
 *
 * .note = the gate makes the same in `place.rs`: whichever comes first, one dir and one whole file
 * .note = one cut short before that file is there is finished by the next
 */
export const genMechTreeDir = (input: {
  gitroot: string;
}): MechTreeDir | null => {
  const runtime = getOneUserRuntimeDir();
  if (runtime === null) return null;
  if (!getFileStatOrNull({ path: runtime })?.isDirectory()) return null;
  const tree = realpathSync(input.gitroot);
  const tree8 = asMechTreeHash({ path: tree });
  const dir = join(runtime, 'rhachet', tree8);

  // it is this person's alone, and so is each dir above it that we make
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const named = join(dir, 'tree');
  if (!existsSync(named))
    setFileDurable(
      { path: named, content: `${tree}\n`, atPeer: 'refuse' },
      { mode: 0o600 },
    );
  mkdirSync(join(dir, 'invocations'), { recursive: true, mode: 0o700 });
  return { tree, tree8, dir };
};
