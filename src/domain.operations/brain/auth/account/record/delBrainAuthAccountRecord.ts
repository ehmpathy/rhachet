import { delFileSync } from '@src/infra/filesystem/delFileSync';

import { getOneBrainAuthAccountRecordPath } from './getOneBrainAuthAccountRecordPath';

/**
 * .what = remove a parked account's record; a no-op when none is there
 * .why = case=12 — `del` forgets the account whole, so no record outlives its token
 */
export const delBrainAuthAccountRecord = (input: {
  home: string;
  brain: string;
  email: string;
}): void => {
  delFileSync({ path: getOneBrainAuthAccountRecordPath(input) });
};
