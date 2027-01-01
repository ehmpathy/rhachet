import { daoMechRoomWanted } from '@src/access/daos/daoMechRoomWanted';
import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import type { MechSockRecipientRef } from '@src/domain.objects/mech/MechSockEventRecord';
import { getAllMechInvocationsAlive } from '@src/domain.operations/mech/invocation/getAllMechInvocationsAlive';
import { getAllMechRoomLeft } from '@src/domain.operations/mech/invocation/getAllMechRoomLeft';
import { getAllMechUnitsInstalled } from '@src/domain.operations/mech/triggs/units/getAllMechUnitsInstalled';
import { asPathSegmentOfUri } from '@src/infra/filesystem/asPathSegmentOfUri';

/**
 * .what = each trigg of a sock that left its name somewhere, and need wait no longer: there is room there by now, or
 *   the invocation it waited on is over
 * .why = a place may free just before a name is left there, and then no one is sent for it. so a wake looks once
 *   more before it ends (F311, F313)
 *
 * .note = one that can't be told is let be: whoever leaves that place tells it
 */
export const getAllMechSockTriggsAwake = (
  input: { trigg: MechSockRecipientRef['trigg'] },
  context: Pick<ContextMechSock, 'places'>,
): string[] => {
  const { tree, runtime } = context.places;
  if (runtime === null) return [];
  const wanted = daoMechRoomWanted.get.all({ runtime });
  if (wanted.length === 0) return [];
  const own = getAllMechUnitsInstalled(tree)
    .flatMap(({ triggs }) => triggs)
    .filter(({ trigg }) => trigg === input.trigg);
  const alive = getAllMechInvocationsAlive({ runtime });
  return own
    .filter(({ trigg8, skill, role }) => {
      const names = wanted.filter((one) => one.trigg8 === trigg8);
      if (names.length === 0) return false;
      const isOver = names.some(
        ({ invocation }) =>
          invocation !== null && !alive.some(({ slug }) => slug === invocation),
      );
      if (isOver) return true;
      const ask = { skill, trigg: input.trigg, role };
      const open = getAllMechRoomLeft(ask, tree).flatMap(({ width, free }) =>
        free === 0 ? [] : [asPathSegmentOfUri({ uri: width })],
      );
      return names.some(
        ({ invocation, segment }) =>
          invocation === null && open.includes(segment),
      );
    })
    .flatMap(({ trigg8 }) => [trigg8]);
};
