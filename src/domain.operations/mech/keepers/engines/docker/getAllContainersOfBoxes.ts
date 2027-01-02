import { z } from 'zod';

import type { MechBoxRef } from '@src/domain.objects/mech/MechBoxRef';
import type { MechKeeperEngineKept } from '@src/domain.objects/mech/MechKeeperEngine';

import { asKeptOfContainer } from './asKeptOfContainer';
import { getOneDockerAnswer } from './getOneDockerAnswer';
import { getOneDockerContainer } from './getOneDockerContainer';

const schemaOfList = z.array(z.object({ Id: z.string() }));

/**
 * .what = each container, up or not, that names one of these boxes as its parent; null where docker gave no
 *   whole answer
 * .why = docker starts one again by itself, and has its slice made anew with no limits. so whoever takes a box
 *   away for good asks first whether any still names it
 *
 * .note = docker's list has no parent in it, so each is asked for by its exid
 */
export const getAllContainersOfBoxes = async (input: {
  socket: string;
  boxes: MechBoxRef[];
  signal: AbortSignal;
}): Promise<MechKeeperEngineKept[] | null> => {
  const { socket, boxes, signal } = input;
  if (boxes.length === 0) return [];
  const answer = await getOneDockerAnswer({
    socket,
    path: '/containers/json?all=true',
    signal,
  });
  if (answer.kind === 'absent') return [];
  const list = schemaOfList.safeParse(
    answer.kind === 'said' ? answer.body : null,
  );
  if (!list.success) return null;
  const found = await Promise.all(
    Array.from(list.data, ({ Id }) =>
      getOneDockerContainer({ socket, ref: Id, signal }),
    ),
  );
  if (found.some((one) => one.kind === 'mute')) return null;
  return found.flatMap((one) => {
    if (one.kind !== 'found') return [];
    const { container } = one;
    const box = boxes.find(({ slice }) => slice === container.parent);
    return box ? [asKeptOfContainer({ container, box })] : [];
  });
};
