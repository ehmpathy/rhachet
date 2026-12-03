import type { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';

import { join } from 'node:path';
import { asBrainAuthHolderKey } from './asBrainAuthHolderKey';
import { getOneBrainAuthHoldersDir } from './getOneBrainAuthHoldersDir';

/**
 * .what = the path of one scope's holder
 * .why = one owner of the layout, so `use`, `get`, `del` and the spawn read the same file
 */
export const getOneBrainAuthHolderPath = (input: {
  home: string;
  brain: string;
  scope: BrainAuthScope;
}): string =>
  join(
    getOneBrainAuthHoldersDir(input),
    `${asBrainAuthHolderKey({ scope: input.scope })}.json`,
  );
