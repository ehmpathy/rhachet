import { asMechLineText } from '@src/domain.operations/mech/invocation/asMechLineText';

import type { MechKeeperRelayWord } from './execMechKeeperRelay';

/**
 * .what = one word of a relay's → the line that the gate reads it by: the word first, then its fields
 */
export const asMechKeeperRelayLine = (input: {
  said: MechKeeperRelayWord;
}): string => {
  const { word, ...fields } = input.said;
  return asMechLineText({ fields: [word, ...Object.values(fields)] });
};
