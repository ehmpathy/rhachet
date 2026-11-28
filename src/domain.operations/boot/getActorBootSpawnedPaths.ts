import { join } from 'node:path';
import { getCloneDir } from '../clone/getCloneDir';
import { BOOT_SPAWNED_DIR_NAME, BOOT_SPAWNED_FILENAMES } from './constants';

/**
 * .what = the spawn boot dir of one clone, `<actor>/clones/serial=<serial>/boot/`, and the paths of
 *         the three files it holds
 * .why = one owner for the layout, so the writer, the drift sweep, the drift reader, and the reap
 *        never join the file names on their own
 * .note = the boot is the clone's own: the bytes of the instant it spawned. so it lives in the
 *         clone's dir and dies with it (`define.clone-scoped-state-lives-in-the-clone-dir`)
 * .note = a subdir, never the clone dir itself: the brain cli reads every file of an `--add-dir`,
 *         so the grant covers the boot files alone, never the clone's identity or history
 */
export const getActorBootSpawnedPaths = (input: {
  actorDir: string;
  serial: string;
}): { dir: string; bootMd: string; metaJson: string; driftMd: string } => {
  const dir = join(getCloneDir(input), BOOT_SPAWNED_DIR_NAME);
  return {
    dir,
    bootMd: join(dir, BOOT_SPAWNED_FILENAMES.bootMd),
    metaJson: join(dir, BOOT_SPAWNED_FILENAMES.metaJson),
    driftMd: join(dir, BOOT_SPAWNED_FILENAMES.driftMd),
  };
};
