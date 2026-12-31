import type { Command } from 'commander';

import { setMechVerbInto } from './setMechVerbInto';

/**
 * .what = adds `rhx del sock://<stream>`: be told no more of an event that failed
 * .why = an event that no skill can ever take has an end too, by one command (F171)
 */
export const invokeDel = ({ program }: { program: Command }): void => {
  const command = program
    .command('del')
    .description('be told no more of an event that failed')
    .argument('<address>', 'sock://<stream>')
    .addHelpText(
      'after',
      [
        '\nexample',
        '  $ rhx del sock://github.events --exid gh:82c4',
        '  $ rhx del sock://github.events --status failed\n',
      ].join('\n'),
    );
  setMechVerbInto.del({ command, asRaw: ([address]) => String(address) });
};
