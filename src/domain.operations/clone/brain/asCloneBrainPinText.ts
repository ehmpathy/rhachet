import type { CloneBrainPin } from '@src/domain.objects/CloneBrainPin';

/**
 * .what = the exact text of a brain.pin.json record
 * .why = the write and the restore compare must agree byte for byte, so one owner
 *   serializes the record
 */
export const asCloneBrainPinText = (input: { pin: CloneBrainPin }): string =>
  JSON.stringify({
    choice: input.pin.choice,
    since: input.pin.since,
    by: input.pin.by,
  }) + '\n';
