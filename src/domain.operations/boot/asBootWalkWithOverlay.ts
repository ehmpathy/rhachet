import { relative, sep } from 'node:path';
import type { BootOverlay } from './BootOverlay';

/**
 * .what = the sorted walk of a boot's root, with each proposed path the walk would reach added once
 * .why = a write that adds a file adds it to the walk; the render then curates it as it would
 *        once the write lands. a proposed path outside the root, or under a dir the walk skips,
 *        is no part of this boot
 *
 * .note = sorted, since the realpath dedupe that follows keeps the FIRST path per file
 */
export const asBootWalkWithOverlay = (input: {
  files: string[];
  overlay: BootOverlay | null;
  rootDir: string;
  skipDirNames: readonly string[];
}): string[] => {
  const isReached = (path: string): boolean =>
    path.startsWith(`${input.rootDir}${sep}`) &&
    !relative(input.rootDir, path)
      .split(sep)
      .slice(0, -1)
      .some((name) => input.skipDirNames.includes(name));
  const pathsProposed = [...(input.overlay?.keys() ?? [])].filter(isReached);
  return [...new Set([...input.files, ...pathsProposed])].sort();
};
