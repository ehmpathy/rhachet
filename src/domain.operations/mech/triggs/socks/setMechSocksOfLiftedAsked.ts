import type { MechQuarantineReach } from '@src/domain.objects/mech/MechQuarantineOrder';
import type { MechSockEventRecord } from '@src/domain.objects/mech/MechSockEventRecord';
import { getAllMechTreesFound } from '@src/domain.operations/mech/invocation/getAllMechTreesFound';
import { isMechTreeGone } from '@src/domain.operations/mech/invocation/isMechTreeGone';

import { getAllMechSocksOwed } from './getAllMechSocksOwed';
import { setMechSocksAsked } from './setMechSocksAsked';

/**
 * .what = some quarantines are lifted → each sock that has an event for whom they refused is asked to run it
 * .why = an event that came meanwhile is `kept`. whoever lifts it wants it run now, and not once the next one comes
 *   (F128)
 *
 * .note = the grove's reaches each worktree, so each one's socks are asked, in that worktree
 */
export const setMechSocksOfLiftedAsked = async (input: {
  lifted: MechQuarantineReach[];
}): Promise<{
  unheard: { tree: string; trigg: MechSockEventRecord['trigg'] }[];
}> => {
  const { lifted } = input;
  if (lifted.length === 0) return { unheard: [] };
  const unheard = await Promise.all(
    getAllMechTreesFound().flatMap((found) => {
      const { tree, tree8 } = found;
      const reaches = lifted.filter(
        (one) => one.tree === null || one.tree === tree,
      );
      if (reaches.length === 0 || isMechTreeGone({ tree })) return [];
      const socks = getAllMechSocksOwed({ tree: found }).flatMap(
        ({ trigg, triggs }) =>
          reaches.some(
            (reach) =>
              (reach.trigg === null || reach.trigg === trigg) &&
              triggs.some(
                ({ skill }) => reach.skill === null || reach.skill === skill,
              ),
          )
            ? [trigg]
            : [],
      );
      const ask = async () => {
        const said = await setMechSocksAsked(
          { triggs: socks },
          { places: { tree: { tree, tree8 }, runtime: found.dir } },
        );
        return said.unheard.flatMap((trigg) => [{ tree, trigg }]);
      };
      return socks.length > 0 ? [ask()] : [];
    }),
  );
  return { unheard: unheard.flat() };
};
