import type { MechBoxRef } from '@src/domain.objects/mech/MechBoxRef';
import type { MechKeeperEngineKept } from '@src/domain.objects/mech/MechKeeperEngine';

import { asKeptOfContainer } from './asKeptOfContainer';
import { getOneDockerContainer } from './getOneDockerContainer';

/**
 * .what = of the containers that a keeper's calls named, each that is up outside its box
 *
 * .note = one call may name it by its exid, and the next by its name: it is told of once
 * .note = one that docker gives no word of in time is left out: the next invocation asks again
 */
export const getAllContainersOutsideBox = async (input: {
  socket: string;
  box: MechBoxRef;
  named: string[];
  signal: AbortSignal;
}): Promise<MechKeeperEngineKept[]> => {
  const { socket, box, named, signal } = input;
  const found = await Promise.all(
    Array.from(named, (ref) => getOneDockerContainer({ socket, ref, signal })),
  );
  return found
    .flatMap((one) => (one.kind === 'found' ? [one.container] : []))
    .filter(({ status, parent }) => status === 'up' && parent !== box.slice)
    .filter(
      ({ exid }, at, all) => all.findIndex((one) => one.exid === exid) === at,
    )
    .flatMap((container) => [asKeptOfContainer({ container, box: null })]);
};
