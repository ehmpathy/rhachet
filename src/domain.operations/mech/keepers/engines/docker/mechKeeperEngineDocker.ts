import { MalfunctionError } from 'helpful-errors';
import { toMilliseconds } from 'iso-time';

import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechKeeperEngine } from '@src/domain.objects/mech/MechKeeperEngine';

import { execDockerRelay } from './execDockerRelay';
import { getAllContainersOfBoxes } from './getAllContainersOfBoxes';
import { getAllContainersOutsideBox } from './getAllContainersOutsideBox';
import { getOneDockerAnswer } from './getOneDockerAnswer';
import { getOneDockerSocket } from './getOneDockerSocket';
import { isDockerUsersOwn } from './isDockerUsersOwn';

/** how long all the questions of one ask may take together */
const genSignal = (): AbortSignal =>
  AbortSignal.timeout(toMilliseconds(MECH_BUILTIN_LIMITS.box.engineWait));

/**
 * .what = docker, as an engine: what a keeper starts by way of it lands in that keeper's box
 *
 * .note = one on another host is `unboxable`: what it starts is under no kernel of ours
 */
export const mechKeeperEngineDocker: MechKeeperEngine = {
  slug: 'docker',
  getOneReach: async () => {
    const socket = getOneDockerSocket();
    if (socket.kind === 'remote') return 'unboxable';
    const answer = await getOneDockerAnswer({
      socket: socket.path,
      path: '/info',
      signal: genSignal(),
    });
    if (answer.kind !== 'said') return answer.kind;
    if (answer.status !== 200) return 'mute';
    return isDockerUsersOwn({ info: answer.body }) ? 'boxable' : 'unboxable';
  },
  genStandIn: async ({ box }) => {
    const socket = getOneDockerSocket();
    if (socket.kind === 'remote')
      throw new MalfunctionError(
        'only a docker that is boxable is stood in for',
        { box },
      );
    const relay = await execDockerRelay({
      socket: socket.path,
      slice: box.slice,
    });
    return {
      env: { DOCKER_HOST: `unix://${relay.socket}` },
      getAllOutsideBox: () =>
        getAllContainersOutsideBox({
          socket: socket.path,
          box,
          named: relay.getAllNamed(),
          signal: genSignal(),
        }),
      close: relay.close,
    };
  },
  getAllKeptOfBoxes: async ({ boxes }) => {
    const socket = getOneDockerSocket();
    return socket.kind === 'remote'
      ? []
      : getAllContainersOfBoxes({
          socket: socket.path,
          boxes,
          signal: genSignal(),
        });
  },
};
