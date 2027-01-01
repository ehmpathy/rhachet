import type { Command } from 'commander';

import { setMechVerbInto } from './setMechVerbInto';

/**
 * .what = adds `rhx get <address>`: what runs there, how each went last, and what refuses it
 * .why = each message names a skill or a trigg by its address, so one command takes any of them (`[i002]`)
 *
 * .note = a skill's bare name works where one role alone has it, as it does for each flag
 */
export const invokeGet = ({ program }: { program: Command }): void => {
  const command = program
    .command('get')
    .description(
      'show what runs at an address, how it went last, and what stops it',
    )
    .argument(
      '<address>',
      'hook://brain.<event>, cron://<period>, sock://<stream>, or a skill, by its name or its skill://… address',
    )
    .addHelpText(
      'after',
      [
        '\neach flag but --output is for a sock:// address alone',
        '\nexample',
        '  $ rhx get hook://brain.onStop',
        '  $ rhx get git.commit.set',
        '  $ rhx get sock://github.events --exid gh:82c4\n',
      ].join('\n'),
    );
  setMechVerbInto.get({ command, asRaw: ([address]) => String(address) });
};
