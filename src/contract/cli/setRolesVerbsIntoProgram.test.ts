import { Command } from 'commander';
import { given, then, useThen, when } from 'test-fns';

import { setRolesVerbsIntoProgram } from './setRolesVerbsIntoProgram';

/** a program of the name rhachet, with a `roles` command or none, and the verbs of a call set into it */
const genProgramOf = async (input: {
  roles: boolean;
  args: string[];
}): Promise<{ verbs: string[] }> => {
  const program = new Command('rhachet');
  const command = input.roles ? program.command('roles') : null;
  await setRolesVerbsIntoProgram({ program, args: input.args });
  return { verbs: command?.commands.flatMap((one) => [one.name()]) ?? [] };
};

describe('setRolesVerbsIntoProgram', () => {
  given('[case1] a program with no `roles` command', () => {
    when('[t0] the verbs of `roles skills` are set', () => {
      const set = useThen('they are set', async () =>
        genProgramOf({ roles: false, args: ['roles', 'skills'] }),
      );

      then('naught is set, and naught is thrown', () => {
        expect(set.verbs).toEqual([]);
      });
    });
  });

  given('[case2] a program with a `roles` command', () => {
    when('[t0] the verbs of `roles skills` are set', () => {
      const set = useThen('they are set', async () =>
        genProgramOf({ roles: true, args: ['roles', 'skills'] }),
      );

      then('the `skills` verb alone is set, for no other is needed', () => {
        expect(set.verbs).toEqual(['skills']);
      });
    });

    when('[t1] the verbs of `roles boot` are set', () => {
      const set = useThen('they are set', async () =>
        genProgramOf({ roles: true, args: ['roles', 'boot'] }),
      );

      then('none is set, so a boot pays for none', () => {
        expect(set.verbs).toEqual([]);
      });
    });

    when('[t2] the verbs of a bare `roles` are set', () => {
      const set = useThen('they are set', async () =>
        genProgramOf({ roles: true, args: ['roles'] }),
      );

      then('each verb that reads mechs is set, to be listed', () => {
        expect([...set.verbs].sort()).toEqual(['mech', 'skills', 'triggs']);
      });
    });
  });
});
