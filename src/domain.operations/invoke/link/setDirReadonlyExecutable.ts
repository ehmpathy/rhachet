import { chmodSync, lstatSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = every file and dir at or under a dir, made readonly and executable
 * .why = an agent must not write over what a package gave, and may still run its skills
 */
export const setDirReadonlyExecutable = (input: { dir: string }): void => {
  for (const entry of readdirSync(input.dir)) {
    const path = join(input.dir, entry);
    const stats = lstatSync(path);

    // a link is not followed, so a link to a parent never loops
    if (stats.isSymbolicLink()) continue;
    if (stats.isDirectory()) setDirReadonlyExecutable({ dir: path });
    if (stats.isFile()) chmodSync(path, 0o555);
  }

  // the dir itself last, once its files are done
  chmodSync(input.dir, 0o555);
};
