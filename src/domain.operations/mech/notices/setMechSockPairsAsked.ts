import { daoMechSockPairAsk } from '@src/access/daos/daoMechSockPairAsk';
import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import { withDiskRefusalAsNull } from '@src/infra/filesystem/withDiskRefusalAsNull';

import { randomBytes } from 'node:crypto';

/**
 * .what = that someone asked, just now, about the events of these pairs: by an `--again`, or by a `del`
 * .why = what fails once more after that is news, though its pair was told of in this very turn. so the next stop has
 *   to see that someone asked in between (F268)
 *
 * .note = a word that is new each time, and no clone's own file is touched: a stop at the same moment loses naught
 * .note = one that can't be written costs a later word at most: the next turn tells it all the same
 */
export const setMechSockPairsAsked = (
  input: {
    /** the clone the events are for; null for the tree's */
    clone: string | null;
    trigg8s: string[];
  },
  context: { places: Pick<ContextMechSock['places'], 'runtime'> },
): void => {
  const { runtime } = context.places;
  if (runtime === null) return;
  const word = randomBytes(4).toString('hex');
  withDiskRefusalAsNull(() => {
    for (const trigg8 of new Set(input.trigg8s))
      daoMechSockPairAsk.set.upsert({
        runtime,
        trigg8,
        clone: input.clone,
        word,
      });
  });
};
