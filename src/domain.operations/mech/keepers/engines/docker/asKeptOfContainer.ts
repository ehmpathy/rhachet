import type { MechBoxRef } from '@src/domain.objects/mech/MechBoxRef';
import type { MechKeeperEngineKept } from '@src/domain.objects/mech/MechKeeperEngine';

import type { DockerContainer } from './getOneDockerContainer';

/**
 * .what = a container, in the words that every engine has for what it keeps
 */
export const asKeptOfContainer = (input: {
  container: DockerContainer;
  box: MechBoxRef | null;
}): MechKeeperEngineKept => ({
  box: input.box,
  noun: 'container',
  name: input.container.name,
  cure: `docker rm -f ${input.container.name}`,
});
