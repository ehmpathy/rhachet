import { asMechTreeOfUnitText } from '@src/domain.operations/mech/tree/asMechTreeOfUnitText';
import { getAllDirEntriesOrNone } from '@src/infra/filesystem/getAllDirEntriesOrNone';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { getOneUserRuntimeDir } from '@src/infra/host/getOneUserRuntimeDir';
import { getOneSystemdUserDir } from '@src/infra/systemd/getOneSystemdUserDir';

import { join } from 'node:path';

/**
 * .what = what one worktree has on this box, outside of itself
 */
export interface MechTreeFound {
  tree: string;
  tree8: string;

  /** its runtime dir, where it has one */
  dir: string | null;

  /** each that an init set aside, to take it away, and then was cut short */
  aside: string[];

  /** its slices that have a drop-in, by whether each is a sum's or a keeper's box */
  sums: string[];
  boxes: string[];
}

const DIR = /^([0-9a-f]{8})(\.gone\..+)?$/;
const DROPIN =
  /^(rhachet-([0-9a-f]{8})(?:-[0-9a-f]{8}(-[0-9a-f]{8})?)?\.slice)\.d$/;

/**
 * .what = each worktree that left aught on this box, there still or not
 * .why = a reboot takes a runtime dir away and no drop-in, and a worktree with no keeper has no drop-in. so
 *   it takes both to find them all (F317)
 *
 * .note = whose each one is, is read in it and never guessed: one that doesn't say is in no list
 * .note = in order of their paths, since what names their files is a hash, and its order tells a reader naught
 */
export const getAllMechTreesFound = (): MechTreeFound[] => {
  const byTree8: Record<string, MechTreeFound> = {};
  const foundOf = (tree8: string, tree: string): MechTreeFound => {
    const found = byTree8[tree8] ?? {
      tree,
      tree8,
      dir: null,
      aside: [],
      sums: [],
      boxes: [],
    };
    byTree8[tree8] = found;
    return found;
  };

  // by the runtime dir of each
  const runtime = getOneUserRuntimeDir();
  const above = runtime === null ? null : join(runtime, 'rhachet');
  for (const name of above ? getAllDirEntriesOrNone({ dir: above }) : []) {
    const [, tree8, isAside] = DIR.exec(name) ?? [];
    if (!above || !tree8) continue;
    const dir = join(above, name);
    const tree = getFileContentOrNull({ path: join(dir, 'tree') });
    if (!tree?.startsWith('/')) continue;
    const found = foundOf(tree8, tree.replace(/\n$/, ''));
    if (isAside) found.aside.push(dir);
    if (!isAside) found.dir = dir;
  }

  // and by the drop-in of each slice
  const units = getOneSystemdUserDir();
  for (const name of getAllDirEntriesOrNone({ dir: units })) {
    const [, slice, tree8, ofBox] = DROPIN.exec(name) ?? [];
    if (!slice || !tree8) continue;
    const text = getFileContentOrNull({ path: join(units, name, 'box.conf') });
    const tree = asMechTreeOfUnitText({ text: text ?? '' });
    if (tree === null) continue;
    const found = foundOf(tree8, tree);
    if (ofBox) found.boxes.push(slice);
    if (!ofBox) found.sums.push(slice);
  }
  return Object.values(byTree8).sort((a, b) => (a.tree < b.tree ? -1 : 1));
};
