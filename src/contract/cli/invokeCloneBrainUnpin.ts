import type { Command } from 'commander';

import { asCloneAddressHuman } from '@src/domain.operations/clone/asCloneAddressHuman';
import { delCloneBrainPin } from '@src/domain.operations/clone/brain/delCloneBrainPin';
import { getOneCloneBrainPinRecord } from '@src/domain.operations/clone/brain/getOneCloneBrainPinRecord';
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
 * .note = rhachet keeps no owner identity; an explicit unpin is read as the owner's intent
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

          // find the clone: --clone, else self
          const clone = getOneCloneBrainTarget({
            repoPath,
            cloneFlag: opts.clone ?? null,
            callerSerial: process.env[CLONE_ENV_KEYS.serial] ?? null,
            usage: 'rhx clone brain unpin --clone @:<slug|serial>',
          });

          // lift the pin; a clone with none, or a corrupt one, converges the same
          const pinPrior = getOneCloneBrainPinRecord({ clone });
          delCloneBrainPin({ clone });
          console.log(
            renderCliOutput({
              mode,
              tree: asCloneBrainUnpinTree({
                addressShown: asCloneAddressHuman(clone),
                pinPrior,
              }),
              data: {
                clone: { serial: clone.serial, slug: clone.slug },
                lifted: pinPrior.status === 'pinned' ? pinPrior.pin : null,
                cleared: pinPrior.status,
              },
            }),
          );
        },
      });
    });
};
