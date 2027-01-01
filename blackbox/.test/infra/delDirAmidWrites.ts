import { rmSync } from 'node:fs';
import { isNativeError } from 'node:util/types';

const LOOKS = { every: 100, most: 50 };

/** whether a file was put into the dir as it was emptied */
const isFilledAnew = (error: unknown): boolean =>
  isNativeError(error) && 'code' in error && error.code === 'ENOTEMPTY';

/**
 * .what = take a dir away, though one that was ended a moment ago may have a write of its own on its way still
 * .why = node's own `maxRetries` tries to take the same dir away again, and never empties it again. so one late file fails each try
 */
export const delDirAmidWrites = (input: { dir: string }): void => {
  for (let look = 1; look <= LOOKS.most; look++) {
    try {
      rmSync(input.dir, { recursive: true, force: true });
      return;
    } catch (error) {
      if (!isFilledAnew(error) || look === LOOKS.most) throw error;
      Atomics.wait(
        new Int32Array(new SharedArrayBuffer(4)),
        0,
        0,
        LOOKS.every,
      );
    }
  }
};
