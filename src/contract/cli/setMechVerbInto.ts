import type { Command } from 'commander';

import type { MechGetFlags } from './execMechGetVerb';
import type { MechSockSetFlags } from './execMechSockSetVerb';
import { setMechSockEventFlagsInto } from './setMechSockEventFlagsInto';

/**
 * .what = the flags and the act of `get`, `set`, or `del`, onto a command that has the address already
 * .why = the short form, `rhx set sock://…`, and the long one, `rhx roles triggs socks event set --into-sock …`,
 *   differ by where the address is typed, and by naught else. so both are made here
 *
 * .note = `asRaw`: the address, wherever that command has it
 */
export const setMechVerbInto = {
  get: (input: {
    command: Command;
    asRaw: (args: unknown[]) => string;
  }): Command =>
    setMechSockEventFlagsInto(input)
      .option('--kind <regex>', 'the events whose whole kind it fits')
      .option('--limit <n>', 'how many events, the latest first (default: 20)')
      .option(
        '--output <tree|json|echo>',
        'for a person, for a machine, or as a skill reads it on stdin',
        'tree',
      )
      .action(async (...args: unknown[]) =>
        (await import('./execMechGetVerb')).execMechGetVerb({
          command: input.command,
          raw: input.asRaw(args),
          flags: input.command.opts<MechGetFlags>(),
        }),
      ),
  set: (input: {
    command: Command;
    asRaw: (args: unknown[]) => string;
  }): Command =>
    setMechSockEventFlagsInto({ command: input.command, pickWith: '--again' })
      .option(
        '--what <json|@stdin>',
        'the event, as {"exid":"gh:82c4","kind":"review","body":null}',
      )
      .option('--again', 'have an event that failed run once more')
      .addHelpText(
        'after',
        '\nexit 0 = it is kept, or none here wants it. any other exit = it is yours still',
      )
      .action(async (...args: unknown[]) =>
        (await import('./execMechSockSetVerb')).execMechSockSetVerb({
          command: input.command,
          raw: input.asRaw(args),
          flags: input.command.opts<MechSockSetFlags>(),
        }),
      ),
  del: (input: {
    command: Command;
    asRaw: (args: unknown[]) => string;
  }): Command =>
    setMechSockEventFlagsInto(input).action(async (...args: unknown[]) =>
      (await import('./execMechSockDelVerb')).execMechSockDelVerb({
        command: input.command,
        raw: input.asRaw(args),
        flags: input.command.opts(),
      }),
    ),
};
