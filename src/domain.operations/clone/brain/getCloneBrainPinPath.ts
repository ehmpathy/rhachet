import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';
import { getActorOndiskDir } from '@src/domain.operations/actor/enrolled/getActorOndiskDir';

import { join } from 'node:path';
import { getCloneDir } from '../getCloneDir';

/**
 * .what = derive the path of one clone's brain pin record
 * .why = the read, the write, and the delete share one path owner, so the three
 *   never disagree on where the pin lives
 */
export const getCloneBrainPinPath = (input: { clone: CloneOndisk }): string =>
  join(
    getCloneDir({
      actorDir: getActorOndiskDir({
        repoPath: input.clone.actor.repoPath,
        exid: input.clone.actor.exid,
      }),
      serial: input.clone.serial,
    }),
    'brain.pin.json',
  );
