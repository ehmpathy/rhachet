/**
 * .what = minimal entrypoint for `rhachet get`, `set`, and `del`, and for each verb of `rhachet roles` but link and init
 * .why = fast startup via skip of registry load; reads from the filesystem directly
 *
 * .note = all but boot and cost are loaded where they are called alone, so a boot pays for none of them
 * .note = this binary handles boot/cost which read from .agent/ symlinks
 *         roles link/init is routed to JIT binary (needs npm package imports)
 * .note = `mech` is rhachet's own steps, which a gate calls: it is here so that each waits on one
 *         start of a binary, and on no node
 *
 * 🔴 .note = `boot` belongs on THIS binary because it fires from a `SessionStart` hook, once
 *    per role, on every session — and the budget gate lives INSIDE it, so the gate's whole
 *    cost is paid on the fast path.
 */
import { Command } from 'commander';
import { withEmojiSpaceShim } from 'emoji-space-shim';

import { emitCliErrorAndExit } from './emitCliErrorAndExit';
import { exitCleanOnClosedPipe } from './exitCleanOnClosedPipe';
import { invokeRolesBoot } from './invokeRolesBoot';
import { invokeRolesBootCost, invokeRolesCost } from './invokeRolesCost';
import { setRolesVerbsIntoProgram } from './setRolesVerbsIntoProgram';

const _invoke = async (): Promise<void> => {
  const args = process.argv.slice(2);
  const program = new Command();
  program
    .name('rhachet')
    .description('bun binary for rhachet get, and rhachet roles')
    // each command below takes this on: a flag after `roles boot cost` is that verb's, never the boot's
    .enablePositionalOptions();

  const rolesCommand = program
    .command('roles')
    .description('what each role here has, and what it costs');

  const { bootCommand } = invokeRolesBoot({ command: rolesCommand });
  invokeRolesBootCost({ bootCommand });
  invokeRolesCost({ command: rolesCommand });
  if (args[0] === 'mech')
    (await import('./invokeMech')).invokeMech({ program });
  await setRolesVerbsIntoProgram({ program, args });
  if (args[0] === 'get') (await import('./invokeGet')).invokeGet({ program });
  if (args[0] === 'set') (await import('./invokeSet')).invokeSet({ program });
  if (args[0] === 'del') (await import('./invokeDel')).invokeDel({ program });

  // 🔴 `parseAsync`, never `parse`. every action here is async, and `parse` returns before
  //    they settle — so a rejected action escaped as an UNHANDLED REJECTION the last handler
  //    below cannot see, and exited 1 whatever the error's class said
  await program.parseAsync(args, { from: 'user' });
};

// wrap entrypoint with emoji shim for correct terminal render
// ⚠️ this entry is its own process root, so it owns its own last error handler — without one,
//   every throw escaped to bun's default render (raw `node_modules` source, a caret, a ten-frame
//   stack, a `Bun v…` footer) and exited 1 even for a `✋ ConstraintError` that owes 2
void withEmojiSpaceShim({
  logic: () => {
    exitCleanOnClosedPipe({
      stream: process.stdout,
      exit: (code) => process.exit(code),
      codePrior: () => process.exitCode,
    });
    return _invoke().catch((error: unknown) =>
      emitCliErrorAndExit({ error, args: process.argv.slice(2) }),
    );
  },
});
