import { lstatSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = how many files a dir has, at any depth
 * .why = the report of a link says how many briefs, skills, and inits it brought
 *
 * .note = a link to a file is counted, and a link to a dir is not followed, so a link to a parent never loops
 */
export const getFileCountOfDir = (input: { dir: string }): number =>
  readdirSync(input.dir).reduce((count, entry) => {
    const path = join(input.dir, entry);
    const stats = lstatSync(path);
    if (stats.isDirectory()) return count + getFileCountOfDir({ dir: path });
    if (stats.isSymbolicLink())
      return statSync(path).isFile() ? count + 1 : count;
    return stats.isFile() ? count + 1 : count;
  }, 0);
