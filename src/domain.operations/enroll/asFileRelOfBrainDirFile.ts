import { join, relative } from 'node:path';

/**
 * .what = the path of a file of a brain dir, relative to the repo
 * .why = a receipt names the file it cut, in the form `git diff` shows it
 */
export const asFileRelOfBrainDirFile = (input: {
  repoPath: string;
  brainDir: string;
  filename: string;
}): string => relative(input.repoPath, join(input.brainDir, input.filename));
