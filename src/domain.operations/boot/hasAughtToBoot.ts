import { getAllFilesFromDir } from '@src/infra/filesystem/getAllFilesFromDir';
import { isFileExecutable } from '@src/infra/filesystem/isFileExecutable';

import { basename } from 'node:path';

/**
 * .what = whether a role has a brief, or a skill that can run
 * .why = a role with neither has naught to tell a brain, and owes no `boot.yml`
 *
 * .note = a dotfile, such as the `.gitkeep` of an empty dir, is no brief
 */
export const hasAughtToBoot = (input: {
  dirsOfBriefs: string[];
  dirsOfSkills: string[];
}): boolean =>
  input.dirsOfBriefs
    .flatMap((dir) => getAllFilesFromDir({ dir }))
    .some((path) => !basename(path).startsWith('.')) ||
  input.dirsOfSkills
    .flatMap((dir) => getAllFilesFromDir({ dir }))
    .some((path) => isFileExecutable({ path }));
