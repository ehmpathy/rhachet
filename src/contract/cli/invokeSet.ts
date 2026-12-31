import type { Command } from 'commander';

import { setMechVerbInto } from './setMechVerbInto';

/**
 * .what = adds `rhx set sock://<stream>`: send an event to the skills that read it, or have one that failed run once more
 * .why = a publisher in any language has one command to call, and one line of json to read back
 */
export const invokeSet = ({ program }: { program: Command }): void => {
  const command = program
    .command('set')
    .description('send an event to a sock, or have one that failed run again')
    .argument('<address>', 'sock://<stream>, the one kind that is sent to')
    .addHelpText(
      'after',
      [
        '\nexit 0 = it is kept, or none here wants it. any other exit = it is yours still',
        '\nexample',
        '  $ rhx set sock://github.events --what @stdin',
        '  $ rhx set sock://github.events --exid gh:82c4 --again\n',
      ].join('\n'),
    );
  setMechVerbInto.set({ command, asRaw: ([address]) => String(address) });
};
