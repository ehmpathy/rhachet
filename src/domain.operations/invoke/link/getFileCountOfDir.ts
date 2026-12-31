import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = how many files a dir has, at any depth
 * .why = the report of a link says how many briefs, skills, and inits it brought
 */
export const getFileCountOfDir = (input: { dir: string }): number =>
  readdirSync(input.dir).reduce((count, entry) => {
    const path = join(input.dir, entry);
    const stats = statSync(path);
    if (stats.isDirectory()) return count + getFileCountOfDir({ dir: path });
    return stats.isFile() ? count + 1 : count;
  }, 0);
