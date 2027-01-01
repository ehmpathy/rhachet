import { Command } from 'commander';
import { getError, given, then, when } from 'test-fns';

import { TEST_FIXTURE_DIRECTORY } from '@src/.test/directory';
import { EXAMPLE_REGISTRY } from '@src/.test/example.use.repo/example.echoRegistry';
import { genMockContextConfigOfUsage } from '@src/.test/genMockContextConfigOfUsage';
import { asLogLines } from '@src/.test/infra/asLogLines';
import type { BrainRepl } from '@src/domain.objects/BrainRepl';
import type { RoleHooksOnDispatch } from '@src/domain.objects/RoleHooksOnDispatch';

import path from 'node:path';
import { invokeAsk } from './invokeAsk';

const EXAMPLE_REPO = path.join(TEST_FIXTURE_DIRECTORY, 'example.use.repo');

/**
 * .what = a program with `ask` alone, that throws where commander would exit
 */
const genProgram = (input: {
  brains: BrainRepl[];
  hooks?: RoleHooksOnDispatch;
}): Command => {
  const program = new Command().name('rhachet');
  invokeAsk(
    { program },
    genMockContextConfigOfUsage({
      isExplicit: true,
      explicitPath: path.join(EXAMPLE_REPO, 'example.rhachet.use.ts'),
      registries: [EXAMPLE_REGISTRY],
      brains: input.brains,
      hooks: input.hooks ?? null,
    }),
  );
  program.commands.forEach((command) =>
    command.exitOverride().configureOutput({ writeErr: () => {} }),
  );
  return program;
};

describe('invokeAsk (integration)', () => {
  /**
   * .mock = a brain that notes what it is asked, and answers one word
   * .why = a real one costs credit, and a run that ci makes may have none
   * .real = invokeAct.integration.test.ts asks a real one, on the live brain flag
   */
  const brainAsk = jest.fn().mockResolvedValue('mock response');
  const brain = {
    repo: 'mock',
    slug: 'test-brain',
    description: 'mock brain for tests',
    ask: brainAsk,
    act: jest.fn(),
  } as unknown as BrainRepl;

  /**
   * .mock = console.log, a spy that keeps each line and prints none
   * .why = the command tells what it asked on stdout, and a test reads what it told
   * .real = the words and their order are the command's own; only the print is left out
   */
  const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
  beforeEach(() => {
    logSpy.mockClear();
    brainAsk.mockClear();
  });

  // the role's briefs are looked up from the cwd
  const originalCwd = process.cwd();
  beforeAll(() => process.chdir(EXAMPLE_REPO));
  afterAll(() => process.chdir(originalCwd));

  given('[case1] a program with a role and a brain', () => {
    when('[t0] a valid role and prompt are given', () => {
      then('the brain is asked, with the prompt', async () => {
        await genProgram({ brains: [brain] }).parseAsync(
          ['ask', '--role', 'echoer', '--ask', 'hello world'],
          { from: 'user' },
        );
        expect(brainAsk).toHaveBeenCalledTimes(1);
        expect(brainAsk.mock.calls[0]![0].prompt).toContain('hello world');
        expect(asLogLines(logSpy).join('\n')).toContain(
          '💧 ask fluid skill repo=echo/role=echoer',
        );
        expect(asLogLines(logSpy).join('\n')).toMatchSnapshot();
      });
    });

    when('[t1] the role is not in any registry', () => {
      then('it is refused, by name', async () => {
        const error = await getError(() =>
          genProgram({ brains: [brain] }).parseAsync(
            ['ask', '--role', 'badrole', '--ask', 'hi'],
            { from: 'user' },
          ),
        );
        expect(error?.message).toContain('no role named');
        expect(error?.message).toMatchSnapshot();
      });
    });

    when('[t2] no prompt is given', () => {
      then('it is refused, and names --ask', async () => {
        const error = await getError(() =>
          genProgram({ brains: [brain] }).parseAsync(
            ['ask', '--role', 'echoer'],
            { from: 'user' },
          ),
        );
        expect(error?.message).toContain('--ask is required');
        expect(error?.message).toMatchSnapshot();
      });
    });

    // an ask names no skill; `act` does
    for (const [at, flag, value] of [
      ['t3', '--skill', 'echo'],
      ['t4', '--attempts', '3'],
      ['t5', '--concurrency', '2'],
    ] as const) {
      when(`[${at}] ${flag} is given`, () => {
        then('it is refused as an unknown option', async () => {
          const error = await getError(() =>
            genProgram({ brains: [brain] }).parseAsync(
              ['ask', '--role', 'echoer', '--ask', 'hi', flag, value],
              { from: 'user' },
            ),
          );
          expect(error?.message).toContain(`unknown option '${flag}'`);
          expect(brainAsk).toHaveBeenCalledTimes(0);
          expect(error?.message).toMatchSnapshot();
        });
      });
    }
  });

  given('[case2] a program with an onInvokeAskInput hook', () => {
    when('[t0] a prompt is given', () => {
      then('the brain is asked what the hook made of it', async () => {
        await genProgram({
          brains: [brain],
          hooks: {
            onInvokeAskInput: [
              (input) => ({ ...input, ask: `${input.ask}, and be brief` }),
            ],
          },
        }).parseAsync(['ask', '--role', 'echoer', '--ask', 'hello'], {
          from: 'user',
        });
        expect(brainAsk.mock.calls[0]![0].prompt).toContain(
          'hello, and be brief',
        );
      });
    });
  });

  given('[case3] a program with no brains', () => {
    when('[t0] a valid role and prompt are given', () => {
      then('it is refused, since no brain is there', async () => {
        const error = await getError(() =>
          genProgram({ brains: [] }).parseAsync(
            ['ask', '--role', 'echoer', '--ask', 'hello'],
            { from: 'user' },
          ),
        );
        expect(error?.message).toContain('no brains available');
        expect(error?.message).toMatchSnapshot();
      });
    });
  });

  given('[case4] a program with ask', () => {
    when('[t0] its help is asked', () => {
      then('it lists what ask takes, and no option it once had', () => {
        const help = genProgram({ brains: [brain] })
          .commands.find((command) => command.name() === 'ask')!
          .helpInformation();
        expect(help).not.toContain('--skill');
        expect(help).not.toContain('--attempts');
        expect(help).not.toContain('--concurrency');
        expect(help).toMatchSnapshot();
      });
    });
  });
});
