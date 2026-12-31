import { ConstraintError } from 'helpful-errors';

import { getActorOndiskDir } from '@src/domain.operations/actor/enrolled/getActorOndiskDir';
import { getHookDispatchManifestPathOfBrainDir } from '@src/domain.operations/brains/dispatch/getHookDispatchManifestPathOfBrainDir';
import { asCloneAddressHuman } from '@src/domain.operations/clone/asCloneAddressHuman';
import { asCloneRef } from '@src/domain.operations/clone/asCloneRef';
import { getCloneBrainDir } from '@src/domain.operations/clone/getCloneBrainDir';
import { getCloneDir } from '@src/domain.operations/clone/getCloneDir';
import { getOneCloneByRef } from '@src/domain.operations/clone/getOneCloneByRef';

import { join } from 'node:path';

/**
 * .what = the clone an intake call is about, with the paths its intake and consumers live at
 * .why = `rhx clone intake get | set` read one clone's intake; the clone is named by an address, else it is
 *   the clone the caller runs in
 *
 * .note = fails loud, with the fix named, when no clone is named and the caller is no clone, or when the
 *   address answers to no clone
 */
export const getOneCloneExchangeIntakeScope = (input: {
  repoPath: string;
  /** a `@:<slug|serial>` address, or null for the clone the caller runs in */
  address: string | null;
  /** the serial `rhx enroll` injects into a clone's env, or null outside a clone */
  serial: string | null;
}): {
  address: string;
  serial: string;
  intakeDir: string;
  manifestPath: string;
} => {
  // the clone named, else the clone the caller runs in
  if (!input.address && !input.serial)
    throw new ConstraintError('no clone to act on the intake of', {
      hint: 'run this inside a clone `rhx enroll` started, or name one: `rhx clone intake get @:driver` or `rhx clone intake set @:driver --as absorbed --for <consumer>`',
      env: 'RHACHET_CLONE_SERIAL is unset',
    });
  const clone = getOneCloneByRef({
    repoPath: input.repoPath,
    ref: input.address
      ? asCloneRef({ raw: input.address })
      : { by: 'serial', serial: input.serial! },
  });
  if (clone === null)
    throw new ConstraintError(
      `no clone answers to '${input.address ?? input.serial}'`,
      {
        // name the one that was looked up, never the caller's own serial beside a named address
        ...(input.address
          ? { address: input.address }
          : { serial: input.serial }),
        hint: 'list clones with `rhx clone list`',
      },
    );

  // the paths beneath its actor
  const actorDir = getActorOndiskDir({
    repoPath: clone.actor.repoPath,
    exid: clone.actor.exid,
  });
  return {
    address: asCloneAddressHuman(clone),
    serial: clone.serial,
    intakeDir: join(getCloneDir({ actorDir, serial: clone.serial }), '.intake'),
    manifestPath: getHookDispatchManifestPathOfBrainDir({
      brainDir: getCloneBrainDir({ actorDir, spawnedAt: clone.spawnedAt }),
    }),
  };
};
