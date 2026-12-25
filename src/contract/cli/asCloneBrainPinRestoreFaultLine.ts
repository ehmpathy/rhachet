import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';
import { asCloneAddressHuman } from '@src/domain.operations/clone/asCloneAddressHuman';
import { getCloneBrainPinPath } from '@src/domain.operations/clone/brain/getCloneBrainPinPath';

/**
 * .what = the stderr notice when a failed set could not restore the prior pin
 * .why = the say's own error is what the caller sees; this line says the pin file may now
 *   name the choice that did not land, and how to check and clear it
 */
export const asCloneBrainPinRestoreFaultLine = (input: {
  clone: CloneOndisk;
  error: Error;
}): string =>
  [
    `🟡 the pin could not be restored after the set failed, so ${getCloneBrainPinPath({ clone: input.clone })} may name the choice that did not land`,
    `   ├─ fault = ${input.error.message}`,
    '   └─ 💡 tip',
    `      └─ check it with \`rhx clone brain get --clone ${asCloneAddressHuman(input.clone)}\`, then unpin or re-pin`,
  ].join('\n');
