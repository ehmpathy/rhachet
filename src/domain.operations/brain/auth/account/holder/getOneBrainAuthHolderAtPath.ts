import { MalfunctionError } from 'helpful-errors';

import { BrainAuthHolder } from '@src/domain.objects/BrainAuthHolder';
import { asJsonObjectOrFault } from '@src/infra/filesystem/asJsonObjectOrFault';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';

/**
 * .what = the holder in one file, or null when the file is absent
 * .why = the one read-and-parse of a holder, shared by the scope read and the list of all holders
 * .note = only an absent file reads as null; a file that does not parse fails loud, so a corrupt
 *   holder is never read as an empty scope. the error names the path, never the content
 */
export const getOneBrainAuthHolderAtPath = (input: {
  path: string;
}): BrainAuthHolder | null => {
  const text = getFileContentOrNull({ path: input.path });
  if (text === null) return null;

  // a bad file is named with its rewrite; a defect in this code propagates with its own stack
  const json = asJsonObjectOrFault({ text });
  if (json.status === 'fault')
    throw new MalfunctionError('a brain auth holder could not be read', {
      path: input.path,
      reason: json.reason,
      hint: 'run `rhx brains auth use --account <email> --scope <scope>` to rewrite it',
    });
  return new BrainAuthHolder(json.value as unknown as BrainAuthHolder); // the file is this module's own write; its shape is the holder's
};
