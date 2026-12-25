import type { Command } from 'commander';

import { asCloneAddressHuman } from '@src/domain.operations/clone/asCloneAddressHuman';
import { delCloneBrainPinUnderLock } from '@src/domain.operations/clone/brain/delCloneBrainPinUnderLock';
import { getOneCloneBrainPinAuthor } from '@src/domain.operations/clone/brain/getOneCloneBrainPinAuthor';
import { getOneRepoPath } from '@src/infra/host/getOneRepoPath';
import { CLONE_ENV_KEYS } from '@src/utils/cloneEnvKeys';

import { asCliOutputMode } from './asCliOutputMode';
import { asCloneBrainUnpinTree } from './asCloneBrainUnpinTree';
import { getCliInvocationArgs } from './getCliInvocationArgs';
import { getOneCloneBrainTarget } from './getOneCloneBrainTarget';
import { renderCliOutput } from './renderCliOutput';
import { withCliOutputErrors } from './withCliOutputErrors';

/**
 * .what = register `rhx clone brain unpin [--clone @:<slug|serial>]`
 * .why = the owner lifts the pin, so later swaps reach the clone again. the brain
 *   itself is not moved
 *
 * .note = idempotent: an unpinned clone is a no-op success. a file-only act, so it
 *   lifts a DEAD seat's pin too
 * .note = a corrupt pin record is cleared too: it is the exit the corrupt-pin error names
 * .note = ASSUMPTION: an explicit unpin is the owner's intent. rhachet keeps no owner
 *   identity, so it cannot tell an owner from any other caller. the bound: any caller in the
 *   repo, the pinned clone itself included, can lift the pin, then swap. the pin stops an
 *   unintended swap (a stray `clone say`, a hook, a peer), never a caller set on one; the
 *   lift is loud: it names its lifter (`by`, and `liftedBy` in json), cautions when the
 *   pinned clone lifts its own pin, and leaves the clone unpinned in `clone brain get`
 */
export const invokeCloneBrainUnpin = ({ brain }: { brain: Command }): void => {
  brain
    .command('unpin')
    .description(
      "lift a clone's brain pin, or clear a corrupt one; the brain is not moved",
    )
    .option(
      '--clone <address>',
      'the clone, as @:<slug|serial>; live or dead (default: the clone this runs inside)',
    )
    .option('--output <mode>', 'output mode: tree (default) or json', 'tree')
    .action(async (opts: { clone?: string; output?: string }) => {
      await withCliOutputErrors({
        args: getCliInvocationArgs({ command: brain }),
        outputRaw: opts.output,
        run: async () => {
          const mode = asCliOutputMode({ raw: opts.output });
          const repoPath = getOneRepoPath({ from: process.cwd() });
          const callerSerial = process.env[CLONE_ENV_KEYS.serial] ?? null;

          // find the clone: --clone, else self
          const clone = getOneCloneBrainTarget({
            repoPath,
            cloneFlag: opts.clone ?? null,
            callerSerial,
            usage: 'rhx clone brain unpin --clone @:<slug|serial>',
          });

          // lift the pin; a clone with none, or a corrupt one, converges the same
          const { pinPrior } = await delCloneBrainPinUnderLock({ clone });

          // name who lifted it, and whether the pinned clone lifted its own
          const lift = {
            by: getOneCloneBrainPinAuthor({ repoPath, callerSerial }),
            isSelf: callerSerial === clone.serial,
          };
          console.log(
            renderCliOutput({
              mode,
              tree: asCloneBrainUnpinTree({
                addressShown: asCloneAddressHuman(clone),
                pinPrior,
                lift,
              }),
              data: {
                clone: { serial: clone.serial, slug: clone.slug },
                lifted: pinPrior.status === 'pinned' ? pinPrior.pin : null,
                cleared: pinPrior.status,
                liftedBy: lift.by,
                liftedBySelf: lift.isSelf,
              },
            }),
          );
        },
      });
    });
};
