import type { Command } from 'commander';
import { ConstraintError } from 'helpful-errors';

import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';
import { getActorOndiskDir } from '@src/domain.operations/actor/enrolled/getActorOndiskDir';
import { asCloneAddressHuman } from '@src/domain.operations/clone/asCloneAddressHuman';
import { asCloneBootDriftLines } from '@src/domain.operations/clone/asCloneBootDriftLines';
import {
  asCloneRef,
  type CloneRef,
} from '@src/domain.operations/clone/asCloneRef';
import { getCloneDir } from '@src/domain.operations/clone/getCloneDir';
import { getOneCloneBootDrift } from '@src/domain.operations/clone/getOneCloneBootDrift';
import { getOneCloneByRef } from '@src/domain.operations/clone/getOneCloneByRef';
import { getOneRepoPath } from '@src/infra/host/getOneRepoPath';
import { CLONE_ENV_KEYS } from '@src/utils/cloneEnvKeys';

import { asCliOutputMode, type CliOutputMode } from './asCliOutputMode';
import { getCliInvocationArgs } from './getCliInvocationArgs';
import { renderCliOutput } from './renderCliOutput';
import { withCliOutputErrors } from './withCliOutputErrors';

/**
 * .what = register `rhx clone boot drift` on the clone group
 * .why = a live clone carries the boot it spawned on; this verb says how far the current boot
 *        has drifted from it, to an editor or an enroller (`--of @:<x>`)
 *
 * .note = the stop-time notice is not this verb's: the framework stop sweep
 *         (`roles cost --all --when hook.onStop`) checks each clone at its stop, beside the boot
 *         budget and the mod pins, so no repo declares a drift hook
 */
export const invokeCloneBoot = (input: { clone: Command }): void => {
  const boot = input.clone
    .command('boot')
    .description("inspect a clone's boot — its drift");

  boot
    .command('drift')
    .description('show the boot drift a clone carries since it spawned')
    .option(
      '--of <address>',
      'the clone to inspect, as @:<slug|serial>; when absent, the clone it runs in',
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
          return runInspect({ of: opts.of ?? null, outputMode });
        },
      });
    });
};

/**
 * .what = print one clone's drift tree on stdout
 * .why = an editor or enroller who meets a stale reply checks the clone in one command (case=6, case=7)
 */
const runInspect = (input: {
  of: string | null;
  outputMode: CliOutputMode;
}): void => {
  // name the clone: --of, else this clone by its serial
  const serial = process.env[CLONE_ENV_KEYS.serial] ?? null;
  const ref = asCloneRefOfInspect({ of: input.of, serial });
  if (ref === null)
    throw new ConstraintError(
      'no clone is named, and this process runs in none',
      {
        hint: 'name one with `--of @:<slug|serial>`; list clones with `rhx clone list`',
      },
    );
  const repoPath = getOneRepoPath({ from: process.cwd() });
  const cloneFound = getOneCloneByRef({ repoPath, ref });
  if (cloneFound === null)
    throw new ConstraintError('no clone answers to that address', {
      address: input.of ?? `@:${serial}`,
      hint: 'list clones with `rhx clone list`',
    });

  // its drift, as a tree or as the same data in json
  const drift = getOneCloneBootDrift(asCloneDirs({ clone: cloneFound }));
  const address = asCloneAddressHuman(cloneFound);
  console.log(
    renderCliOutput({
      mode: input.outputMode,
      tree: asCloneBootDriftLines({ for: 'inspect', address, drift }).join(
        '\n',
      ),
      data: { address, serial: cloneFound.serial, drift },
    }),
  );
};

/**
 * .what = the clone the inspector names: --of, else the clone this process runs in, else none
 */
const asCloneRefOfInspect = (input: {
  of: string | null;
  serial: string | null;
}): CloneRef | null => {
  // an explicit address wins
  if (input.of !== null) return asCloneRef({ raw: input.of });

  // inside a clone, the clone itself
  if (input.serial) return { by: 'serial', serial: input.serial };

  // outside a clone, with no address, no clone is named
  return null;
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
