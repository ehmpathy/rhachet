import type { MechNoticeFact } from '@src/domain.objects/mech/MechNoticeFact';
import { getAllCloneProcsLeft } from '@src/domain.operations/clone/getAllCloneProcsLeft';

import type { MechNoticeLook } from './genMechNoticeLook';

/** a command longer than this says no more by the rest of it */
const COMMAND_MOST = 200;

/**
 * .what = each process that this clone's own shell left alive, by its command, with the `kill` of it
 * .why = no budget reaches what is no mech, so the person here is told that it is there, and may end it (F24)
 *
 * .note = never ended by us: whoever left it may mean it to be there
 * .note = at a stop alone, since a clone that boots has left none yet
 */
export const getAllMechNoticesOfProcsLeft = (
  look: Pick<MechNoticeLook, 'clone' | 'moment' | 'platform'>,
): MechNoticeFact[] => {
  const { clone, moment, platform } = look;
  if (clone === null || moment === 'boot' || platform !== 'linux') return [];
  return getAllCloneProcsLeft({ serial: clone, pid: process.pid }).flatMap(
    ({ pid, startTicks, command }): MechNoticeFact[] => [
      {
        // a pid is given to another in time, so it is told apart by when it started
        about: `${pid} ${startTicks}`,
        lastAsk: null,
        whose: { kind: 'clone', clone },
        to: 'person',
        stand: 'tell',
        files: [],
        said: {
          kind: 'node',
          node: {
            text:
              command.length > COMMAND_MOST
                ? `${command.slice(0, COMMAND_MOST)}…`
                : command,
            below: [`if it is not to be there, end it with kill ${pid}`],
          },
        },
      },
    ],
  );
};
