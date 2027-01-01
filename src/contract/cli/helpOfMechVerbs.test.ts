import { Command } from 'commander';
import { given, then, when } from 'test-fns';

import { invokeDel } from './invokeDel';
import { invokeGet } from './invokeGet';
import { invokeRolesMech } from './invokeRolesMech';
import { invokeRolesSkills } from './invokeRolesSkills';
import { invokeRolesTriggs } from './invokeRolesTriggs';
import { invokeSet } from './invokeSet';

/** each verb below a command that has none below it, by the words a person types */
const getAllVerbsBelow = (input: {
  command: Command;
  words: string[];
}): { call: string; command: Command }[] =>
  input.command.commands.flatMap((command) => {
    const words = [...input.words, command.name()];
    return command.commands.length > 0
      ? getAllVerbsBelow({ command, words })
      : [{ call: words.join(' '), command }];
  });

/** what `--help` of each prints, at one width whatever the terminal */
const getAllHelps = (): { call: string; help: string }[] => {
  const said: string[] = [];
  const program = new Command('rhx')
    .configureHelp({ helpWidth: 100 })
    .configureOutput({ writeOut: (text) => said.push(text) });
  invokeGet({ program });
  invokeSet({ program });
  invokeDel({ program });
  const command = program.command('roles');
  invokeRolesSkills({ command });
  invokeRolesTriggs({ command });
  invokeRolesMech({ command });
  return getAllVerbsBelow({ command: program, words: ['rhx'] }).flatMap(
    (verb) => {
      said.length = 0;
      verb.command.outputHelp();
      return [{ call: verb.call, help: said.join('') }];
    },
  );
};

describe('the help of each verb that reads or sets a mech', () => {
  given('[case1] the verbs as the cli has them', () => {
    const helps = getAllHelps();

    when('[t0] the verbs are listed', () => {
      then('each one is here', () => {
        expect(helps.length).toBeGreaterThan(0);
        expect(helps.flatMap(({ call }) => [call])).toMatchSnapshot();
      });
    });

    helps.forEach(({ call, help }, index) =>
      when(`[t${index + 1}] ${call} --help`, () => {
        then('it names its usage, its flags, and an example to copy', () => {
          expect(help).toContain(`Usage: ${call} `);
          expect(help).toContain('Options:');
          expect(help).toContain('example\n  $ rhx ');
        });

        then('it is as snapped', () => {
          expect(help).toMatchSnapshot();
        });
      }),
    );
  });
});
