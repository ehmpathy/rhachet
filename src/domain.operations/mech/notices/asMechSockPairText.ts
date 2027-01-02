import { asMechName } from '@src/domain.operations/mech/address/asMechName';
import { asMechSockRecipientText } from '@src/domain.operations/mech/triggs/socks/asMechSockRecipientText';

import type { MechSockPairOpen } from './getAllMechSockPairsOpen';

/**
 * .what = a trigg of a sock and a recipient, as a person reads them: `sock://github.events · say.hello · for the tree`
 * .why = an event that failed, and one that waits, are told in the same words
 */
export const asMechSockPairText = (input: {
  pair: MechSockPairOpen;

  /** the clone of the pair, with the slug it has, or null for the tree */
  clone: { serial: string; slug: string | null } | null;
}): string => {
  const { recipient, installed } = input.pair;
  return [
    recipient.trigg,
    installed
      ? asMechName({ address: installed.skill })
      : 'a trigg that is gone',
    asMechSockRecipientText({ clone: input.clone }),
  ].join(' · ');
};
