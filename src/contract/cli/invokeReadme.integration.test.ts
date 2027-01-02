import { Command } from 'commander';
import { getError, given, then, when } from 'test-fns';

import { EXAMPLE_REGISTRY } from '@src/.test/example.use.repo/example.echoRegistry';
import { genMockContextConfigOfUsage } from '@src/.test/genMockContextConfigOfUsage';

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { invokeReadme } from './invokeReadme';

describe('invokeReadme (integration)', () => {
  given(
    '[case1] a CLI program with invokeReadme registered using EXAMPLE_REGISTRY',
    () => {
      const program = new Command();
      /**
       * .mock = console.log, a spy that keeps each line and prints none
       * .why = the command prints the readme on stdout, and a test reads what it printed
       * .real = the words and their order are the command's own; only the print is left out
       */
      const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
      beforeEach(() => logSpy.mockClear());

      // register with mock context that provides the example registry
      const mockContext = genMockContextConfigOfUsage({
        isExplicit: true,
        registries: [EXAMPLE_REGISTRY],
      });
      invokeReadme({ program }, mockContext);

      when('[t0] invoked with only --repo', () => {
        then('it should print the repo readme', async () => {
          await program.parseAsync(['readme', '--repo', 'echo'], {
            from: 'user',
          });

          expect(logSpy).toHaveBeenCalledWith('📜 echo.readme');
          const readmeContent = readFileSync(
            resolve(process.cwd(), EXAMPLE_REGISTRY.readme.uri),
            'utf-8',
          );
          expect(logSpy).toHaveBeenCalledWith(
            expect.stringContaining(readmeContent.split('\n')[0]!),
          );
          expect(logSpy.mock.calls.flat().join('\n')).toMatchSnapshot();
        });
      });

      when('[t0b] its help is asked', () => {
        then('it names the flags that it takes', () => {
          const help = program.commands
            .find((command) => command.name() === 'readme')
            ?.helpInformation();
          expect(help).not.toContain('--skill');
          expect(help).toMatchSnapshot();
        });
      });

      when('[t1] invoked with --role only', () => {
        then('it should print the role readme', async () => {
          await program.parseAsync(['readme', '--role', 'echoer'], {
            from: 'user',
          });

          expect(logSpy).toHaveBeenCalledWith('📜 echoer.readme');
          const roleReadmeContent = readFileSync(
            resolve(process.cwd(), EXAMPLE_REGISTRY.roles[0]!.readme.uri),
            'utf-8',
          );
          expect(logSpy).toHaveBeenCalledWith(
            expect.stringContaining(roleReadmeContent.split('\n')[0]!),
          );
          expect(logSpy.mock.calls.flat().join('\n')).toMatchSnapshot();
        });
      });

      when('[t2] invoked with --skill', () => {
        then('it is refused as an unknown option', async () => {
          const strict = new Command().exitOverride();
          invokeReadme({ program: strict }, mockContext);
          strict.commands.forEach((command) =>
            command.exitOverride().configureOutput({ writeErr: () => {} }),
          );
          const error = await getError(() =>
            strict.parseAsync(
              ['readme', '--role', 'echoer', '--skill', 'echo'],
              { from: 'user' },
            ),
          );
          expect(error?.message).toContain(`unknown option '--skill'`);
          expect(error?.message).toMatchSnapshot();
        });
      });

      when('[t3] invoked with an unknown role', () => {
        then('it should throw a missing role error', async () => {
          const error = await getError(() =>
            program.parseAsync(['readme', '--role', 'notreal'], {
              from: 'user',
            }),
          );

          expect(error?.message).toContain(
            `no role named "notreal" found in any registry`,
          );
          expect(error?.message).toMatchSnapshot();
        });
      });

      when('[t4] invoked with an unknown repo', () => {
        then('it should throw a missing repo error', async () => {
          const error = await getError(() =>
            program.parseAsync(['readme', '--repo', 'notreal'], {
              from: 'user',
            }),
          );

          expect(error?.message).toContain('no repo named "notreal"');
          expect(error?.message).toMatchSnapshot();
        });
      });
    },
  );
});
