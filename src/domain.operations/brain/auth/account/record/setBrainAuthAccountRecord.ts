import type { BrainAuthAccountRecord } from '@src/domain.objects/BrainAuthAccountRecord';
import { setFileAtomic } from '@src/infra/setFileAtomic';

import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { getOneBrainAuthAccountRecordPath } from './getOneBrainAuthAccountRecordPath';

/**
 * .what = write a parked account's record, whole
 * .why = `set` writes who the account is and when its token lapses; `get` updates its last week
 * .note = written whole via setFileAtomic, so a reader never sees half a file
 */
export const setBrainAuthAccountRecord = (input: {
  home: string;
  record: BrainAuthAccountRecord;
}): void => {
  const path = getOneBrainAuthAccountRecordPath({
    home: input.home,
    brain: input.record.account.brain,
    email: input.record.account.email,
  });
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  setFileAtomic(
    { path, content: JSON.stringify(input.record, null, 2) },
    { mode: 0o600 },
  );
};
