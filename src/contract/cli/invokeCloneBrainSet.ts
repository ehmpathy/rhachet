import type { Command } from 'commander';

import { asCloneAddressHuman } from '@src/domain.operations/clone/asCloneAddressHuman';
import { asCloneBrainChoice } from '@src/domain.operations/clone/brain/asCloneBrainChoice';
import { getOneCloneBrainPinAuthor } from '@src/domain.operations/clone/brain/getOneCloneBrainPinAuthor';
import { setCloneBrainChoice } from '@src/domain.operations/clone/brain/setCloneBrainChoice';
import { getCloneLiveSocketPath } from '@src/domain.operations/clone/getCloneLiveSocketPath';
import { getHomeHash } from '@src/infra/host/getHomeHash';
import { getOneRepoPath } from '@src/infra/host/getOneRepoPath';
import { CLONE_ENV_KEYS } from '@src/utils/cloneEnvKeys';

import { asCliOutputMode } from './asCliOutputMode';
import { asCloneBrainPinRestoreFaultLine } from './asCloneBrainPinRestoreFaultLine';
import { asCloneBrainSetTree } from './asCloneBrainSetTree';
import { asCloneSayWaitLineSink } from './asCloneSayWaitLineSink';
import { execCloneSay } from './execCloneSay';
import { getCliInvocationArgs } from './getCliInvocationArgs';
import { getOneCloneBrainTarget } from './getOneCloneBrainTarget';
import { renderCliOutput } from './renderCliOutput';
import { withCliOutputErrors } from './withCliOutputErrors';

/**
 * .what = register `rhx clone brain set <choice> [--pin] [--clone @:<slug|serial>]`
 * .why =
 *   - a seat owner sets its clone's brain and pins it, so no later caller (a `clone say`,
 *     a hook, a peer clone, or the clone itself) can move it
 *   - a set is a `/model <choice>` sent through the same pipe as `clone say`, so there
 *     is one write path to the brain
 *
 * .note = the pin rules live in `setCloneBrainChoice`; this verb finds the clone,
 *   injects the say, and renders
 */
export const invokeCloneBrainSet = ({ brain }: { brain: Command }): void => {
  brain
    .command('set <choice>')
    .description(
      "set a live clone's brain choice via /model; --pin keeps it against later swaps. without --pin, a set on a pinned clone is refused. quote a choice with brackets, so the shell passes it whole: rhx clone brain set 'claude-opus-5-5[1m]' --pin",
    )
    .option(
      '--pin',
      'pin the choice, so every later /model aimed at this clone is refused until `rhx clone brain unpin`. the choice is pinned as typed: the brain-cli owns its names, so check each letter',
    )
    .option(
      '--clone <address>',
      'the clone, as @:<slug|serial>; it must be live (default: the clone this runs inside)',
    )
    .option('--output <mode>', 'output mode: tree (default) or json', 'tree')
    .action(
      async (
        choiceRaw: string,
        opts: { pin?: boolean; clone?: string; output?: string },
      ) => {
        await withCliOutputErrors({
          args: getCliInvocationArgs({ command: brain }),
          outputRaw: opts.output,
          run: async () => {
            const mode = asCliOutputMode({ raw: opts.output });
            const choice = asCloneBrainChoice({ raw: choiceRaw });
            const repoPath = getOneRepoPath({ from: process.cwd() });
            const callerSerial = process.env[CLONE_ENV_KEYS.serial] ?? null;

            // find the clone: --clone, else self; then require it live
            const clone = getOneCloneBrainTarget({
              repoPath,
              cloneFlag: opts.clone ?? null,
              callerSerial,
              usage: 'rhx clone brain set <choice> --clone @:<slug|serial>',
            });
            const socketPath = await getCloneLiveSocketPath({
              clone,
              currentHostHash: getHomeHash(),
            });

            // set the choice and move the pin; the say goes through the clone say pipe
            const result = await setCloneBrainChoice(
              {
                clone,
                choice,
                pinFlag: opts.pin === true,
                pinBy: getOneCloneBrainPinAuthor({ repoPath, callerSerial }),
              },
              {
                sayToClone: ({ message }) =>
                  execCloneSay({
                    repoPath,
                    clone,
                    socketPath,
                    message,
                    force: false,
                    targetAsked: 'enqueue',
                    debug: false,
                    callerSerial,
                    logWaitLine: asCloneSayWaitLineSink({ repoPath, mode }),
                    pinGate: 'owner-moves-pin',
                  }),
                onRestoreFault: ({ error }) =>
                  console.error(
                    asCloneBrainPinRestoreFaultLine({ clone, error }),
                  ),
              },
            );

            // report what was set, what was said, and how the pin moved
            console.log(
              renderCliOutput({
                mode,
                tree: asCloneBrainSetTree({
                  addressShown: asCloneAddressHuman(clone),
                  choice,
                  said: result.said.record,
                  pin: result.pinOutcome,
                }),
                data: {
                  clone: { serial: clone.serial, slug: clone.slug },
                  choice,
                  said: result.said.record,
                  pin: result.pinNow,
                },
              }),
            );
          },
        });
      },
    );
};
