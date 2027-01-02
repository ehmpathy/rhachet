import { daoMechRoomWanted } from '@src/access/daos/daoMechRoomWanted';
import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import { getAllMechInvocationsAlive } from '@src/domain.operations/mech/invocation/getAllMechInvocationsAlive';
import { getAllMechUnitsInstalled } from '@src/domain.operations/mech/triggs/units/getAllMechUnitsInstalled';
import { asPathSegmentOfUri } from '@src/infra/filesystem/asPathSegmentOfUri';

import { asMechSockAddress } from './asMechSockAddress';
import { setMechSockLine } from './setMechSockLine';

/**
 * .what = each sock's trigg that left its name at one of these widths, told that a place there is free
 * .why = an event that found no place has no process of ours that waits for one. whoever leaves a place has it
 *   asked again (F301)
 *
 * .note = one that waits for an invocation is told once that very one is over, and by no other place that frees (F313)
 * .note = each name stays: the wake that hears of it takes it away. so where no one hears, the next one to leave a
 *   place there tells it once more
 * .note = a name that no unit has goes: its trigg is gone, and a sync has settled what it owed
 */
export const setMechSocksWantedAwake = async (
  input: { widths: string[] },
  context: { tree: { tree: string; tree8: string; dir: string } },
): Promise<{ told: string[] }> => {
  const { tree } = context;
  const segments = input.widths.flatMap((width) => [
    asPathSegmentOfUri({ uri: width }),
  ]);
  const wanted = daoMechRoomWanted.get
    .all({ runtime: tree.dir })
    .filter(({ segment }) => segments.includes(segment));
  if (wanted.length === 0) return { told: [] };
  const installed = getAllMechUnitsInstalled(tree).flatMap(
    ({ triggs }) => triggs,
  );
  for (const { trigg8, path } of wanted)
    if (!installed.some((one) => one.trigg8 === trigg8))
      daoMechRoomWanted.del({ path });

  // a place is of no use to one that waits for an invocation to be over
  const alive = wanted.some(({ invocation }) => invocation !== null)
    ? getAllMechInvocationsAlive({ runtime: tree.dir })
    : [];
  const due = wanted.filter(
    ({ invocation }) => !alive.some(({ slug }) => slug === invocation),
  );
  const told = await Promise.all(
    [...new Set(due.flatMap(({ trigg8 }) => [trigg8]))].flatMap((trigg8) => {
      const found = installed.find((one) => one.trigg8 === trigg8);
      const trigg = found && asMechSockAddress({ address: found.trigg });
      if (!trigg) return [];
      const send = async (): Promise<string[]> => {
        const { reply } = await setMechSockLine(
          {
            trigg,
            sent: { word: 'room', trigg8 },
            wait: MECH_BUILTIN_LIMITS.socks.sockRoomSend,
            atAbsent: async () => 'give-up',
          },
          { tree },
        );
        return reply ? [trigg8] : [];
      };
      return [send()];
    }),
  );
  return { told: told.flat() };
};
