import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import { asMechLineFields } from '@src/domain.operations/mech/text/asMechLineFields';

import { spawnSync } from 'node:child_process';
import { getOneMechGatePath } from './gate/getOneMechGatePath';

/**
 * .what = how many more invocations may begin at each width that one of a skill on a trigg would take a place in
 * .why = the gate alone counts them, so a wake asks it, and starts no more than would find a place (F311)
 *
 * .note = null at a width with no limit. none at all where there is no gate here: then no width binds either
 */
export const getAllMechRoomLeft = (
  input: { skill: string; trigg: string; role: RoleLinkRef },
  context: { tree: string },
): { width: string; free: number | null }[] => {
  const { path } = getOneMechGatePath();
  if (!path) return [];
  const { status, stdout } = spawnSync(
    path,
    [
      'room',
      ...['--tree', context.tree],
      ...['--skill', input.skill],
      ...['--trigg', input.trigg],
      ...['--role', `${input.role.repo}/${input.role.role}`],
    ],
    { env: process.env, stdio: ['ignore', 'pipe', 'ignore'] },
  );
  if (status !== 0) return [];
  return stdout
    .toString('utf8')
    .split('\n')
    .flatMap((line) => {
      const [width, free] = asMechLineFields({ line });
      return width && free
        ? [{ width, free: free === '-' ? null : Number(free) }]
        : [];
    });
};
