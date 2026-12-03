import { MalfunctionError } from 'helpful-errors';

import { BrainAuthAccountRecord } from '@src/domain.objects/BrainAuthAccountRecord';
import { asJsonObjectOrFault } from '@src/infra/filesystem/asJsonObjectOrFault';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';

import { getOneBrainAuthAccountRecordPath } from './getOneBrainAuthAccountRecordPath';

/**
 * .what = one parked account's record, or null when none was written
 * .why = `get` reads the lapse date and the last week from it; `use` refuses a lapsed account by it
 * .note = only an absent file reads as null; a file that exists but does not parse fails loud, so a
 *   corrupt record is never mistaken for an account never set
 */
export const getOneBrainAuthAccountRecord = (input: {
  home: string;
  brain: string;
  email: string;
}): BrainAuthAccountRecord | null => {
  const path = getOneBrainAuthAccountRecordPath(input);
  const text = getFileContentOrNull({ path });
  if (text === null) return null;

  // a bad file is named with its rewrite; a defect in this code propagates with its own stack
  const json = asJsonObjectOrFault({ text });
  if (json.status === 'fault')
    throw new MalfunctionError('an account record could not be read', {
      path,
      reason: json.reason,
      hint: `run \`rhx brains auth set --account ${input.email}\` to rewrite it`,
    });
  return new BrainAuthAccountRecord(
    json.value as unknown as BrainAuthAccountRecord, // the file is this module's own write; its shape is the record's
  );
};
