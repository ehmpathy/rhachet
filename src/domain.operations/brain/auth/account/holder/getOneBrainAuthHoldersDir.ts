import { getOneBrainAuthStorageDir } from '@src/domain.operations/brain/auth/account/record/getOneBrainAuthStorageDir';

import { join } from 'node:path';

/**
 * .what = the dir every holder of a brain sits in
 * .why = `get` lists it to name each account's scopes; one owner of the path
 */
export const getOneBrainAuthHoldersDir = (input: {
  home: string;
  brain: string;
}): string => join(getOneBrainAuthStorageDir(input), 'holders');
