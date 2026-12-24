import type { Command } from 'commander';
import { now } from 'iso-time';

import { CloneBrainPin } from '@src/domain.objects/CloneBrainPin';
import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';
import { asCloneAddressCanonical } from '@src/domain.operations/clone/asCloneAddressCanonical';
import { asCloneAddressHuman } from '@src/domain.operations/clone/asCloneAddressHuman';
import { asCloneBrainChoice } from '@src/domain.operations/clone/brain/asCloneBrainChoice';
import { asCloneBrainPinRefusal } from '@src/domain.operations/clone/brain/asCloneBrainPinRefusal';
import { delCloneBrainPin } from '@src/domain.operations/clone/brain/delCloneBrainPin';
import { getOneCloneBrainPin } from '@src/domain.operations/clone/brain/getOneCloneBrainPin';
import { setCloneBrainPin } from '@src/domain.operations/clone/brain/setCloneBrainPin';
import { getCloneLiveSocketPath } from '@src/domain.operations/clone/getCloneLiveSocketPath';
import { getOneCloneByAddress } from '@src/domain.operations/clone/getOneCloneByAddress';
import { getOneCloneByRef } from '@src/domain.operations/clone/getOneCloneByRef';
import { getOneRepoPath } from '@src/infra/host/getOneRepoPath';
import { CLONE_ENV_KEYS } from '@src/utils/cloneEnvKeys';

import { asCliOutputMode } from './asCliOutputMode';
import {
  asCloneBrainSetTree,
  type CloneBrainSetPinOutcome,
} from './asCloneBrainSetTree';
import { asCloneBrainTargetAddress } from './asCloneBrainTargetAddress';
import { execCloneSay } from './execCloneSay';
import { getCliInvocationArgs } from './getCliInvocationArgs';
import { renderCliOutput } from './renderCliOutput';
import { withCliOutputErrors } from './withCliOutputErrors';

/**
 * .what = who sets a pin: the caller's clone address, or `human` from a plain shell
 * .why = a pin records its author, so a reader of `get` or a refusal knows whose seat it is
 */
const getPinAuthor = (input: {
  repoPath: string;
  callerSerial: string | null;
}): string => {
  if (input.callerSerial === null) return 'human';
  const caller = getOneCloneByRef({
    repoPath: input.repoPath,
    ref: { by: 'serial', serial: input.callerSerial },
  });
  return caller === null
    ? `@:${input.callerSerial}`
    : asCloneAddressCanonical(caller);
};

/**
 * .what = how a `set` changes the pin, from the prior pin and whether `--pin` was passed
 * .why = four outcomes, one owner; the verb reads as narrative over the named outcome
 */
const asPinOutcome = (input: {
  pinFlag: boolean;
  pinPrior: CloneBrainPin | null;
  choice: string;
}): CloneBrainSetPinOutcome => {
  if (!input.pinFlag) return { outcome: 'none' };
  if (input.pinPrior === null) return { outcome: 'held' };
  if (input.pinPrior.choice === input.choice)
    return { outcome: 'unchanged', prior: input.pinPrior };
  return { outcome: 'moved', prior: input.pinPrior };
};

/**
 * .what = whether a set outcome writes a fresh pin record
 * .why = a new pin and a moved pin each write; an unchanged pin and no pin do not
 */
const isPinOutcomeWritten = (input: {
  pinOutcome: CloneBrainSetPinOutcome;
}): boolean =>
  input.pinOutcome.outcome === 'held' || input.pinOutcome.outcome === 'moved';

/**
 * .what = restore a clone's pin to what it was before a `set --pin` wrote over it
 * .why = a say that fails after the pin write must leave the seat as it began: unpinned
 *   if it was, or pinned to the prior choice if it was
 */
const setCloneBrainPinRestored = (input: {
  clone: CloneOndisk;
  pinPrior: CloneBrainPin | null;
}): void =>
  input.pinPrior === null
    ? delCloneBrainPin({ clone: input.clone })
    : setCloneBrainPin({ clone: input.clone, pin: input.pinPrior });

/**
 * .what = register `rhx clone brain set <choice> [--pin] [--clone @:<slug|serial>]`
 * .why =
 *   - a seat owner sets its clone's brain and pins it, so a route, a hook, or a peer
 *     cannot move it: every later `/model` aimed at the clone is refused
 *   - a set is a `/model <choice>` sent through the same pipe as `clone say`, so there
 *     is one write path to the brain
 *
 * .note = without `--pin`, a set on a pinned clone is refused like any other swap
 * .note = the pin is written BEFORE the say, so no swap slips in while the say runs; if
 *   the say fails, the prior pin is restored and the say's own error surfaces
 */
export const invokeCloneBrainSet = ({ brain }: { brain: Command }): void => {
  brain
    .command('set <choice>')
    .description(
      "set a clone's brain choice via /model; --pin holds it against later swaps",
    )
    .option(
      '--pin',
      'pin the choice: every later /model aimed at this clone is refused until `rhx clone brain unpin`',
    )
    .option(
      '--clone <address>',
      'the clone, as @:<slug|serial> (default: the clone this runs inside)',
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

            // resolve the clone: --clone, else self; then require it live
            const address = asCloneBrainTargetAddress({
              cloneFlag: opts.clone ?? null,
              callerSerial,
              usage:
                'rhx clone brain set <choice> --pin --clone @:<slug|serial>',
            });
            const clone = getOneCloneByAddress({ repoPath, address });
            const socketPath = await getCloneLiveSocketPath({ clone });

            // a set without --pin is a swap like any other, so a pin refuses it
            const message = `/model ${choice}`;
            const pinPrior = getOneCloneBrainPin({ clone });
            const pinFlag = opts.pin === true;
            if (!pinFlag && pinPrior !== null)
              throw asCloneBrainPinRefusal({ clone, pin: pinPrior, message });

            // write the pin before the say, so a swap that lands mid-say meets it
            const pinOutcome = asPinOutcome({ pinFlag, pinPrior, choice });
            const pinWritten = isPinOutcomeWritten({ pinOutcome })
              ? new CloneBrainPin({
                  choice,
                  since: now(),
                  by: getPinAuthor({ repoPath, callerSerial }),
                })
              : null;
            if (pinWritten !== null)
              setCloneBrainPin({ clone, pin: pinWritten });

            // send `/model <choice>`; on failure, restore the prior pin and rethrow
            const said = await execCloneSay({
              repoPath,
              clone,
              socketPath,
              message,
              force: false,
              targetAsked: 'enqueue',
              debug: false,
              mode,
            }).catch((error: unknown) => {
              if (pinWritten !== null)
                setCloneBrainPinRestored({ clone, pinPrior });
              throw error;
            });

            // report what was set, what was said, and how the pin moved
            console.log(
              renderCliOutput({
                mode,
                tree: asCloneBrainSetTree({
                  addressShown: asCloneAddressHuman(clone),
                  addressCanonical: asCloneAddressCanonical(clone),
                  choice,
                  said: said.record,
                  pin: pinOutcome,
                }),
                data: {
                  clone: { serial: clone.serial, slug: clone.slug },
                  choice,
                  said: said.record,
                  pin: pinWritten ?? pinPrior,
                },
              }),
            );
          },
        });
      },
    );
};
