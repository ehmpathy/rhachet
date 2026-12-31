import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';

import { asMechCachePath } from './asMechCachePath';

/**
 * .what = the words of each manifest as it was last whole here, by its path
 * .why = a slip in a file takes naught away till it is mended (F230). the words, and not what they came
 *   to, since a later rhachet reads the same words
 *
 * .note = it is a cache: one that is gone or cut short is empty, and a role with a fault then has no
 *   last words
 */
export const getAllMechTextsLast = (input: {
  gitroot: string;
}): Record<string, string> => {
  const parsed = ((): unknown => {
    try {
      return JSON.parse(
        getFileContentOrNull({
          path: asMechCachePath({ ...input, of: 'manifests' }),
        }) ?? '{}',
      );
    } catch (error) {
      if (!(error instanceof SyntaxError) && asErrnoCode({ error }) === null)
        throw error;
      return {};
    }
  })();
  if (typeof parsed !== 'object' || parsed === null) return {};
  return Object.fromEntries(
    Object.entries(parsed).filter(
      (pair): pair is [string, string] => typeof pair[1] === 'string',
    ),
  );
};
