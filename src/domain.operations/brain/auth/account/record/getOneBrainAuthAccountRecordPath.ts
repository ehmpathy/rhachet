import { join } from 'node:path';
import { getOneBrainAuthStorageDir } from './getOneBrainAuthStorageDir';

/**
 * .what = the path of one parked account's record
 * .why = keyed by email, the same key the keyrack files the token under
 */
export const getOneBrainAuthAccountRecordPath = (input: {
  home: string;
  brain: string;
  email: string;
}): string =>
  join(
    getOneBrainAuthStorageDir({ home: input.home, brain: input.brain }),
    'accounts',
    `${input.email}.json`,
  );
