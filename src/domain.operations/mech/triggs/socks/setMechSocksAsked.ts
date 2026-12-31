import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechSockEventRecord } from '@src/domain.objects/mech/MechSockEventRecord';

import { setMechSockLine } from './setMechSockLine';

/**
 * .what = ask each of these socks to run what it owes, all at once
 * .why = an event that is owed after a power cut, a cure, or a lift has its next go now, and not as the next one
 *   comes (F51, F128)
 *
 * .note = `unheard`: no one answered there. naught is lost by that: what is owed is on disk
 */
export const setMechSocksAsked = async (
  input: { triggs: MechSockEventRecord['trigg'][] },
  context: Pick<ContextMechSock, 'places'>,
): Promise<{ unheard: MechSockEventRecord['trigg'][] }> => {
  const triggs = [...new Set(input.triggs)];
  const unheard = await Promise.all(
    triggs.flatMap((trigg) => {
      const ask = async () => {
        const { reply } = await setMechSockLine(
          {
            trigg,
            sent: { word: 'ask' },
            wait: MECH_BUILTIN_LIMITS.socks.sockReplyWait,
            atAbsent: async () => 'give-up',
          },
          context.places,
        );
        return reply ? [] : [trigg];
      };
      return [ask()];
    }),
  );
  return { unheard: unheard.flat() };
};
