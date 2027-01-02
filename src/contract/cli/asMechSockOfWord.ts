import { ConstraintError } from 'helpful-errors';

import type { MechSockRecipientRef } from '@src/domain.objects/mech/MechSockEventRecord';
import { asTriggOfAddress } from '@src/domain.operations/mech/address/asTriggOfAddress';
import { asMechSockAddress } from '@src/domain.operations/mech/triggs/socks/asMechSockAddress';

/**
 * .what = the address that `set` and `del` take: a sock's, and no other
 * .why = a tick is set by the clock, and a hook by the brain, so no one sends either
 */
export const asMechSockOfWord = (input: {
  raw: string;
}): MechSockRecipientRef['trigg'] => {
  const { raw } = input;
  const { lack } = asTriggOfAddress({ address: raw });
  const trigg = asMechSockAddress({ address: raw });
  if (trigg && lack === null) return trigg;
  throw new ConstraintError(
    trigg && lack
      ? lack
      : `'${raw}' is no sock's address, and this takes no other`,
    {
      address: raw,
      hint: 'see each one here with: rhx roles triggs socks get',
    },
  );
};
