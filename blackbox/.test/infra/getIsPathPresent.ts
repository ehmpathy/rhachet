import * as fs from 'node:fs/promises';

/**
 * .what = whether a path is on disk, where only a `ENOENT` reads as absent
 * .why = a `.catch(() => false)` reads every errno (`EACCES`, `ENOTDIR`, ...) as absent, so a
 *   path the suite could not read would pass an absence check; any other errno is rethrown
 */
export const getIsPathPresent = async (input: {
  path: string;
  isLink?: boolean;
}): Promise<boolean> => {
  try {
    await (input.isLink ? fs.lstat(input.path) : fs.stat(input.path));
    return true;
  } catch (error) {
    // by shape, never `instanceof Error`: a node error from the host realm fails it under jest
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'ENOENT'
    )
      return false;
    throw error;
  }
};
