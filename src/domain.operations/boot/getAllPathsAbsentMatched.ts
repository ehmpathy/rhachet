import picomatch from 'picomatch';

import { statSync } from 'node:fs';
import { relative } from 'node:path';

/**
 * .what = the paths, absent from disk, that any of the globs matches by its pattern alone
 * .why = a boot curates its resources by a disk glob, which sees only files on disk. a path the
 *        walk names that is not on disk is either a proposed file (a write-time check renders
 *        the boot a write would leave) or one that vanished after the walk. each is matched as
 *        the disk glob would match it once present, so a proposed file is curated as its write
 *        would leave it, and a vanished one reaches the say read, whose refusal names the race
 *
 * .note = a path on disk is never matched here: the disk glob already gave its verdict on it
 * .note = the match is picomatch's, the matcher fast-glob itself compiles each pattern with,
 *   against the path relative to the glob's cwd; a `./` at the front is struck, as fast-glob strikes it
 */
export const getAllPathsAbsentMatched = (input: {
  paths: string[];
  globs: string[];
  cwd: string;
}): string[] => {
  // only a path the disk lacks is the disk glob's blind spot
  const pathsAbsent = input.paths.filter(
    (path) => !statSync(path, { throwIfNoEntry: false }),
  );
  if (pathsAbsent.length === 0) return [];

  // one compiled matcher over every pattern, then one test per absent path
  const isMatched = picomatch(
    input.globs.map((glob) => glob.replace(/^\.\//, '')),
  );
  return pathsAbsent.filter((path) => isMatched(relative(input.cwd, path)));
};
