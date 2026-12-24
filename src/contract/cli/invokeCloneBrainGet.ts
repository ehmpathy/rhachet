import type { Command } from 'commander';

import { asCloneAddressHuman } from '@src/domain.operations/clone/asCloneAddressHuman';
import { getOneCloneBrainPin } from '@src/domain.operations/clone/brain/getOneCloneBrainPin';
import { getOneCloneByAddress } from '@src/domain.operations/clone/getOneCloneByAddress';
import { getOneRepoPath } from '@src/infra/host/getOneRepoPath';
import { CLONE_ENV_KEYS } from '@src/utils/cloneEnvKeys';

import { asCliOutputMode } from './asCliOutputMode';
import { asCloneBrainGetTree } from './asCloneBrainGetTree';
import { asCloneBrainTargetAddress } from './asCloneBrainTargetAddress';
import { getCliInvocationArgs } from './getCliInvocationArgs';
import { renderCliOutput } from './renderCliOutput';
import { withCliOutputErrors } from './withCliOutputErrors';

/**
 * .what = register `rhx clone brain get [--clone @:<slug|serial>]`
 * .why = an owner, or a route driver before it swaps, reads whether a seat is pinned
 *   and to what. `--output json` is the read a route driver needs
 *
 * .note = a read of the pin file only — it answers for a DEAD or DEAF clone too
 */
export const invokeCloneBrainGet = ({ brain }: { brain: Command }): void => {
  brain
    .command('get')
    .description("read a clone's brain choice and pin")
    .option(
      '--clone <address>',
      'the clone, as @:<slug|serial> (default: the clone this runs inside)',
    )
    .option('--output <mode>', 'output mode: tree (default) or json', 'tree')
    .action(async (opts: { clone?: string; output?: string }) => {
      await withCliOutputErrors({
        args: getCliInvocationArgs({ command: brain }),
        outputRaw: opts.output,
        run: async () => {
          const mode = asCliOutputMode({ raw: opts.output });
          const repoPath = getOneRepoPath({ from: process.cwd() });

          // resolve the clone: --clone, else self
          const address = asCloneBrainTargetAddress({
            cloneFlag: opts.clone ?? null,
            callerSerial: process.env[CLONE_ENV_KEYS.serial] ?? null,
            usage: 'rhx clone brain get --clone @:<slug|serial>',
          });
          const clone = getOneCloneByAddress({ repoPath, address });

          // read the pin; its choice is the one rhachet last sent
          const pin = getOneCloneBrainPin({ clone });
          console.log(
            renderCliOutput({
              mode,
              tree: asCloneBrainGetTree({
                addressShown: asCloneAddressHuman(clone),
                pin,
              }),
              data: {
                clone: { serial: clone.serial, slug: clone.slug },
                choice: pin?.choice ?? null,
                pin,
              },
            }),
          );
        },
      });
    });
};
