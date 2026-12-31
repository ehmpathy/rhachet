import type { Command } from 'commander';
import { ConstraintError } from 'helpful-errors';

import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';
import { getActorOndiskDir } from '@src/domain.operations/actor/enrolled/getActorOndiskDir';
import { getOneCloneBootHash } from '@src/domain.operations/boot/getOneCloneBootHash';
import { asCloneAddressHuman } from '@src/domain.operations/clone/asCloneAddressHuman';
import { asCloneBootDriftLines } from '@src/domain.operations/clone/asCloneBootDriftLines';
import { asCloneBootDriftReader } from '@src/domain.operations/clone/asCloneBootDriftReader';
import { asCloneBootVersionLines } from '@src/domain.operations/clone/asCloneBootVersionLines';
import {
  asCloneRef,
  type CloneRef,
} from '@src/domain.operations/clone/asCloneRef';
import { getOneBootHashOfActor } from '@src/domain.operations/clone/fleet/getOneBootHashOfActor';
import { getCloneDir } from '@src/domain.operations/clone/getCloneDir';
import { getCloneSerialOfCaller } from '@src/domain.operations/clone/getCloneSerialOfCaller';
import { getOneCloneBootDrift } from '@src/domain.operations/clone/getOneCloneBootDrift';
import { getOneCloneByAddress } from '@src/domain.operations/clone/getOneCloneByAddress';
import { getOneRepoPath } from '@src/infra/host/getOneRepoPath';

import { asCliOutputMode, type CliOutputMode } from './asCliOutputMode';
import { getCliInvocationArgs } from './getCliInvocationArgs';
import { renderCliOutput } from './renderCliOutput';
import { withCliOutputErrors } from './withCliOutputErrors';

/**
 * .what = register `rhx clone boot drift` and `rhx clone boot version` on the clone group
 * .why = a live clone carries the boot it booted on; `version` names that boot and the actor's
 *        current one, `drift` says how far the current boot has moved from it, to an editor, an
 *        enroller, or the clone itself (`--of @self`)
 *
 * .note = the stop-time notice is not this verb's: the framework stop sweep
 *         (`roles cost --all --when hook.onStop`) checks each clone at its stop, beside the boot
 *         budget and the mod pins, so no repo declares a drift hook
 */
export const invokeCloneBoot = (input: { clone: Command }): void => {
  const boot = input.clone
    .command('boot')
    .description("inspect a clone's boot — its version and its drift");

  boot
    .command('drift')
    .description(
      'show how far the current boot has moved from the boot a clone booted on',
    )
    .option(
      '--of <address>',
      'the clone to inspect, as @:<slug|serial> or @self; when absent, the clone it runs in',
    )
    .option('--output <mode>', 'output mode: tree (default) or json')
    .action(async (opts: { of?: string; output?: string }) => {
      await withCliOutputErrors({
        args: getCliInvocationArgs({ command: boot }),
        outputRaw: opts.output,
        run: async () => {
          // validate the output mode before any read
          const outputMode = asCliOutputMode({ raw: opts.output ?? 'tree' });

          // the named clone, or this one
          return runDrift({ of: opts.of ?? null, outputMode });
        },
      });
    });

  boot
    .command('version')
    .description(
      "show the boot a clone booted on, and its actor's current boot",
    )
    .option(
      '--of <address>',
      'the clone to inspect, as @:<slug|serial> or @self; when absent, the clone it runs in',
    )
    .option('--output <mode>', 'output mode: tree (default) or json')
    .action(async (opts: { of?: string; output?: string }) => {
      await withCliOutputErrors({
        args: getCliInvocationArgs({ command: boot }),
        outputRaw: opts.output,
        run: async () => {
          // validate the output mode before any read
          const outputMode = asCliOutputMode({ raw: opts.output ?? 'tree' });

          // the named clone, or this one
          return runVersion({ of: opts.of ?? null, outputMode });
        },
      });
    });
};

/**
 * .what = print one clone's drift tree on stdout
 * .why = an editor or enroller who meets a stale reply checks the clone in one command (case=6, case=7)
 */
const runDrift = (input: {
  of: string | null;
  outputMode: CliOutputMode;
}): void => {
  // the clone, and its drift
  const { clone, dirs } = getCloneOfInspect({ of: input.of });
  const drift = getOneCloneBootDrift(dirs);
  const address = asCloneAddressHuman(clone);

  // the reader: the inspected clone itself, or any other
  const reader = asCloneBootDriftReader({
    callerSerial: getCloneSerialOfCaller(),
    inspectedSerial: clone.serial,
  });

  // as a tree or as the same data in json
  console.log(
    renderCliOutput({
      mode: input.outputMode,
      tree: asCloneBootDriftLines({
        for: 'inspect',
        reader,
        address,
        drift,
      }).join('\n'),
      data: { address, serial: clone.serial, drift },
    }),
  );
};

/**
 * .what = print one clone's boot version on stdout: the boot it booted on, and the current boot
 * .why = a human or the clone itself can tell, by hash alone, whether it runs the current boot
 */
const runVersion = (input: {
  of: string | null;
  outputMode: CliOutputMode;
}): void => {
  // the clone, the boot it booted on, and its actor's current boot
  const { clone, dirs } = getCloneOfInspect({ of: input.of });
  const booted = getOneCloneBootHash({
    actorDir: dirs.actorDir,
    serial: dirs.serial,
  });
  const current = getOneBootHashOfActor({ actorDir: dirs.actorDir });
  const address = asCloneAddressHuman(clone);

  // as a tree or as the same data in json
  console.log(
    renderCliOutput({
      mode: input.outputMode,
      tree: asCloneBootVersionLines({ address, booted, current }).join('\n'),
      data: {
        address,
        serial: clone.serial,
        booted,
        current,
        isCurrent: booted !== null && booted === current,
      },
    }),
  );
};

/**
 * .what = the clone an inspector names, found on disk, with its dirs
 * .why = both verbs read the same clone the same way, and fail the same way
 */
const getCloneOfInspect = (input: {
  of: string | null;
}): {
  clone: CloneOndisk;
  dirs: { actorDir: string; cloneDir: string; serial: string };
} => {
  // name the clone: --of, else this clone
  const serial = getCloneSerialOfCaller();
  const ref = asCloneRefOfInspect({ of: input.of, serial });
  const repoPath = getOneRepoPath({ from: process.cwd() });
  const clone = getOneCloneByAddress({
    repoPath,
    ref,
    self: { serial, hintOutside: HINT_OUTSIDE },
  });

  // only an explicit --of can name no clone; the self ref fails loud inside the lookup
  if (clone === null)
    throw new ConstraintError('no clone answers to that address', {
      address: input.of,
      hint: 'list clones with `rhx clone list`',
    });
  return { clone, dirs: asCloneDirs({ clone }) };
};

/**
 * .what = the hint when no clone is named and this process runs in none
 * .why = `boot` names its clone by the `--of` flag, not a positional, so its fix names the flag
 */
const HINT_OUTSIDE =
  'name one with `--of @:<slug|serial>`; list clones with `rhx clone list`';

/**
 * .what = the clone the inspector names: --of, else the clone this process runs in
 * .note = an absent --of names the clone this process runs in, the same as `--of @self`;
 *         outside a clone, each fails loud with the flag and the list command
 */
const asCloneRefOfInspect = (input: {
  of: string | null;
  serial: string | null;
}): CloneRef => {
  // an explicit address wins; `@self` and `@:self` parse to the self ref like any verb's
  if (input.of !== null) return asCloneRef({ raw: input.of });

  // outside a clone, no clone is named
  if (!input.serial)
    throw new ConstraintError(
      'no clone is named, and this process runs in none',
      { hint: HINT_OUTSIDE },
    );

  // inside a clone, the clone itself
  return { by: 'self' };
};

/**
 * .what = the actor dir, clone dir and serial of a clone
 */
const asCloneDirs = (input: {
  clone: CloneOndisk;
}): { actorDir: string; cloneDir: string; serial: string } => {
  const actorDir = getActorOndiskDir({
    repoPath: input.clone.actor.repoPath,
    exid: input.clone.actor.exid,
  });
  return {
    actorDir,
    cloneDir: getCloneDir({ actorDir, serial: input.clone.serial }),
    serial: input.clone.serial,
  };
};
