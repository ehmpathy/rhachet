import type { Command } from 'commander';
import { ConstraintError } from 'helpful-errors';

import { asCloneAddressHuman } from '@src/domain.operations/clone/asCloneAddressHuman';
import { asCloneSerialHuman } from '@src/domain.operations/clone/asCloneSerialHuman';
import { getCloneReachState } from '@src/domain.operations/clone/getCloneReachState';
import { getCloneSerialOfCaller } from '@src/domain.operations/clone/getCloneSerialOfCaller';
import { getOneCloneSelf } from '@src/domain.operations/clone/getOneCloneSelf';
import { getOneRepoPath } from '@src/infra/host/getOneRepoPath';

import { asCliOutputMode } from './asCliOutputMode';
import { getCliInvocationArgs } from './getCliInvocationArgs';
import { renderCliOutput } from './renderCliOutput';
import { withCliOutputErrors } from './withCliOutputErrors';

/**
 * .what = the fix whoami names when run outside a clone
 * .why = whoami takes no address, so its fix names the spawn path, not an address form
 */
const HINT_OUTSIDE = 'whoami works from within a clone spawned by `rhx enroll`';

/**
 * .what = register `rhx clone whoami` on the clone group
 * .why =
 *   - a clone that self-manages must learn its OWN address in one read (usecase.11):
 *     its serial is injected into its env at spawn, so it reads that, never a
 *     fragile pid/cwd match
 *   - `--output json` carries the clone's actor exid (`actorExid`), so the clone can then run
 *     `rhx clone list @<actorExid>` to enumerate its SIBLING clones — the wish's
 *     self-management motive, end to end
 *
 * .note = run OUTSIDE a clone (a plain shell, no injected serial) it fails loud —
 *   a caller is never handed a fabricated self-identity
 */
export const invokeCloneWhoami = ({ clone }: { clone: Command }): void => {
  clone
    .command('whoami')
    .description("show THIS clone's own address (run from within a clone)")
    .option('--output <mode>', 'output mode: tree (default) or json', 'tree')
    .action(async (opts: { output?: string }) => {
      await withCliOutputErrors({
        args: getCliInvocationArgs({ command: clone }),
        outputRaw: opts.output,
        run: async () => {
          const mode = asCliOutputMode({ raw: opts.output });

          // the spawn injects this clone's serial into its env; absent = not a clone
          const serial = getCloneSerialOfCaller();
          if (!serial)
            throw new ConstraintError('not run inside an enrolled clone', {
              hint: HINT_OUTSIDE,
            });

          const repoPath = getOneRepoPath({ from: process.cwd() });
          const self = getOneCloneSelf({
            repoPath,
            serial,
            hintOutside: HINT_OUTSIDE,
          });

          const reachState = await getCloneReachState({ clone: self });
          const address = asCloneAddressHuman(self);
          const actorExid = self.actor.exid;

          /**
           * 🚨 the tree renders the SHORT serial on both rows, the same form `clone list`
           *   shows — so a clone that reads its own identity is handed the address a human
           *   beside it would be handed (`rule.require.short-serial-for-unslugged-clones`).
           *
           * ⚠️ .the judgment this row makes, stated rather than assumed = `whoami` reports
           *   the clone's OWN identity, so a reader could argue identity wants the
           *   canonical 36-char form. it does not, for one checkable reason: the canonical
           *   form is ALREADY on the `--output json` twin below, untouched. a machine reads
           *   that; this tree is read by a human or by a brain that will type what it sees.
           *   were the json twin absent, this call would go the other way.
           */
          const tree = [
            `😶 you are ${address}`,
            `   ├─ serial=${asCloneSerialHuman({ serial: self.serial })}`,
            `   ├─ state=${reachState}`,
            `   └─ actor=@${actorExid}`,
          ].join('\n');

          console.log(
            renderCliOutput({
              mode,
              tree,
              data: {
                serial: self.serial,
                slug: self.slug,
                reachState,
                actorExid,
              },
            }),
          );
        },
      });
    });
};
