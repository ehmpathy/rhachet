import { Command } from 'commander';
import { genBrainRepl as genBrainReplAnthropic } from 'rhachet-brains-anthropic';
import { genBrainRepl as genBrainReplOpenAI } from 'rhachet-brains-openai';
import { getError, given, then, when } from 'test-fns';
import { z } from 'zod';

import { TEST_FIXTURE_DIRECTORY } from '@src/.test/directory';
import { EXAMPLE_BRAIN } from '@src/.test/example.use.repo/example.echoBrain';
import { EXAMPLE_REGISTRY } from '@src/.test/example.use.repo/example.echoRegistry';
import { genMockContextConfigOfUsage } from '@src/.test/genMockContextConfigOfUsage';
import { describeBrainLiveOnDemand } from '@src/.test/infra/describeBrainLiveOnDemand';
import type { BrainRepl } from '@src/domain.objects/BrainRepl';
import { Role } from '@src/domain.objects/Role';
import type { RoleRegistry } from '@src/domain.objects/RoleRegistry';

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { EXAMPLE_REPO_WITH_RIGID_SKILL } from '../../../.test/assets/example.repo/directory';
import { testerRole } from '../../../.test/assets/example.repo/repo-with-role-with-rigid-skill/role';
import { invokeAct } from './invokeAct';

describe('invokeAct (integration)', () => {
  given('[case1] a CLI program with invokeAct registered', () => {
    // create test role with rigid skill schema
    const testRole = new Role({
      slug: 'summarizer',
      name: 'Summarizer',
      purpose: 'test role for invokeAct integration tests',
      readme: { uri: '.test/readme.md' },
      traits: [],
      skills: {
        rigid: {
          summarize: {
            input: z.object({ content: z.string() }),
            output: z.object({ summary: z.string() }),
          },
        },
        dirs: { uri: '.agent/repo=.this/role=summarizer/skills' },
        refs: [],
      },
      briefs: { dirs: { uri: '.agent/repo=.this/role=summarizer/briefs' } },
    });

    const testRegistry: RoleRegistry = {
      slug: '.this',
      readme: { uri: '.test/readme.md' },
      roles: [testRole],
    };

    const program = new Command();
    program.exitOverride(); // prevent process.exit in tests

    // register with mock context that has no brains (to test error handling)
    const mockContext = genMockContextConfigOfUsage({
      isExplicit: true,
      explicitPath: '/fake/rhachet.use.ts',
      registries: [testRegistry],
      brains: [],
      hooks: null,
    });
    invokeAct({ program }, mockContext);

    when('[t0] act command is invoked with no brains available', () => {
      then('it throws error about no brains', async () => {
        const args = [
          'act',
          '--role',
          'summarizer',
          '--skill',
          'summarize',
          '--input',
          '{"content":"hello"}',
        ];
        const error = await getError(() =>
          program.parseAsync(args, { from: 'user' }),
        );

        expect(error?.message).toContain('no brains available');
      });
    });

    when('[t1] act command is invoked with nonexistent role', () => {
      // need brains for this test to reach the role validation logic
      const programWithBrain = new Command();
      programWithBrain.exitOverride();

      const simpleBrain = {
        repo: 'test',
        slug: 'test/brain',
        description: 'test brain',
        ask: async () => ({ content: '' }),
        act: async () => ({ result: '' }),
      };

      const brainContext = genMockContextConfigOfUsage({
        isExplicit: true,
        explicitPath: '/fake/rhachet.use.ts',
        registries: [testRegistry],
        brains: [simpleBrain as any],
        hooks: null,
      });
      invokeAct({ program: programWithBrain }, brainContext);

      then('it throws error about role not found', async () => {
        const args = [
          'act',
          '--role',
          'nonexistent',
          '--skill',
          'summarize',
          '--input',
          '{"content":"hello"}',
        ];
        const error = await getError(() =>
          programWithBrain.parseAsync(args, { from: 'user' }),
        );

        expect(error?.message).toContain('no role named');
      });
    });

    when('[t2] act command is invoked with invalid brain format', () => {
      // need brains for this test to reach the brain validation logic
      const programWithBrain = new Command();
      programWithBrain.exitOverride(); // prevent process.exit in tests

      // create a simple brain-like object (not a mock - just minimum required structure)
      const simpleBrain = {
        repo: 'test',
        slug: 'test/brain',
        description: 'test brain',
        ask: async () => ({ content: '' }),
        act: async () => ({ result: '' }),
      };

      const formatContext = genMockContextConfigOfUsage({
        isExplicit: true,
        explicitPath: '/fake/rhachet.use.ts',
        registries: [testRegistry],
        brains: [simpleBrain as any],
        hooks: null,
      });
      invokeAct({ program: programWithBrain }, formatContext);

      then('it throws error about format', async () => {
        const args = [
          'act',
          '--role',
          'summarizer',
          '--skill',
          'summarize',
          '--brain',
          'invalid-format', // missing slash
          '--input',
          '{"content":"hello"}',
        ];
        const error = await getError(() =>
          programWithBrain.parseAsync(args, { from: 'user' }),
        );

        expect(error?.message).toContain('invalid brain format');
      });
    });

    when('[t3] act command is invoked with --attempts but no --output', () => {
      // need brains for this test
      const programWithBrain = new Command();
      programWithBrain.exitOverride(); // prevent process.exit in tests

      const simpleBrain = {
        repo: 'test',
        slug: 'test/brain',
        description: 'test brain',
        ask: async () => ({ content: '' }),
        act: async () => ({ result: '' }),
      };

      const attemptsContext = genMockContextConfigOfUsage({
        isExplicit: true,
        explicitPath: '/fake/rhachet.use.ts',
        registries: [testRegistry],
        brains: [simpleBrain as any],
        hooks: null,
      });
      invokeAct({ program: programWithBrain }, attemptsContext);

      then('it throws error requiring --output', async () => {
        const args = [
          'act',
          '--role',
          'summarizer',
          '--skill',
          'summarize',
          '--attempts',
          '3',
          '--input',
          '{"content":"hello"}',
        ];
        const error = await getError(() =>
          programWithBrain.parseAsync(args, { from: 'user' }),
        );

        expect(error?.message).toContain('--attempts requires --output');
      });
    });
  });

  given('[case2] the example repo, whose brain echoes', () => {
    const exampleRepo = path.join(TEST_FIXTURE_DIRECTORY, 'example.use.repo');
    const outputDir = path.join(exampleRepo, '.temp', 'invokeAct');

    // the skill's file is looked up from the cwd, by the parent and by each attempt
    const originalCwd = process.cwd();
    beforeAll(() => process.chdir(exampleRepo));
    afterAll(() => process.chdir(originalCwd));

    // the attempts set the exit code of this process; keep it jest's own
    const exitCodeBefore = process.exitCode;
    afterEach(() => {
      process.exitCode = exitCodeBefore;
    });

    const genProgram = (): Command => {
      const program = new Command().name('rhachet');
      invokeAct(
        { program },
        genMockContextConfigOfUsage({
          isExplicit: true,
          explicitPath: path.join(exampleRepo, 'example.rhachet.use.ts'),
          registries: [EXAMPLE_REGISTRY],
          brains: [EXAMPLE_BRAIN],
          hooks: null,
        }),
      );
      return program;
    };

    when('[t0] a rigid skill is asked for with --attempts 3', () => {
      then('each attempt writes an output of its own', async () => {
        const slug = `${Date.now()}.attempts`;
        await genProgram().parseAsync(
          [
            'act',
            '--role',
            'echoer',
            '--skill',
            'echo',
            '--attempts',
            '3',
            '--output',
            path.join(outputDir, `${slug}.md`),
            '--input',
            '{"ask":"hello"}',
          ],
          { from: 'user' },
        );
        expect(process.exitCode).toEqual(0);
        for (const attempt of [1, 2, 3])
          expect(
            readFileSync(
              path.join(outputDir, `${slug}.i${attempt}.md`),
              'utf-8',
            ),
          ).toEqual('hello');
      });
    });

    when('[t1] a skill the role does not have is asked for', () => {
      then('it is refused, by name, before any attempt runs', async () => {
        const error = await getError(() =>
          genProgram().parseAsync(
            [
              'act',
              '--role',
              'echoer',
              '--skill',
              'notreal',
              '--attempts',
              '3',
              '--output',
              path.join(outputDir, 'never.md'),
            ],
            { from: 'user' },
          ),
        );
        expect(error?.message).toContain('notreal');
        expect(existsSync(path.join(outputDir, 'never.i1.md'))).toEqual(false);
        expect(error?.message).toMatchSnapshot();
      });
    });

    when('[t2] its help is asked', () => {
      then('it lists what act takes', () => {
        const help = genProgram()
          .commands.find((command) => command.name() === 'act')!
          .helpInformation();
        expect(help).toContain('--attempts');
        expect(help).toMatchSnapshot();
      });
    });
  });

  // each case in this block calls a live brain, so the block runs only on demand
  describeBrainLiveOnDemand(
    'given: a CLI program with invokeAct registered (happy path with real brain)',
    () => {
      const testAssetDir = EXAMPLE_REPO_WITH_RIGID_SKILL;
      const originalCwd = process.cwd();

      beforeAll(() => {
        // switch to test asset directory for skill discovery
        process.chdir(testAssetDir);
      });

      afterAll(() => {
        process.chdir(originalCwd);
      });

      // create real brains via genBrainRepl: haiku is the default (the test key reaches it);
      // codex is named explicitly, to prove --brain routes the call to the openai service
      // note: external brains from npm packages don't have spec yet; cast for compatibility
      const brainHaiku = genBrainReplAnthropic({
        slug: 'claude/code/haiku',
      }) as unknown as BrainRepl;
      const brainCodex = genBrainReplOpenAI({
        slug: 'openai/codex',
      }) as unknown as BrainRepl;

      const testRegistry: RoleRegistry = {
        slug: '.this',
        readme: { uri: '.test/readme.md' },
        roles: [testerRole],
      };

      const program = new Command();
      program.exitOverride();
      // .mock = a passthrough `jest.spyOn(console, 'log')`; no behavior is replaced
      // .why = invokeAct prints its run header through console.log and takes no log sink, so
      //   the spy is the one seam that observes it
      // .real = the brain, the skill and the cli all run for real; the spy only records
      const logSpy = jest.spyOn(console, 'log');

      beforeEach(() => {
        logSpy.mockClear();
      });

      // register with mock context that provides the tester registry and brain
      const happyContext = genMockContextConfigOfUsage({
        isExplicit: true,
        explicitPath: '/fake/rhachet.use.ts',
        registries: [testRegistry],
        brains: [brainHaiku, brainCodex],
        hooks: null,
      });
      invokeAct({ program }, happyContext);

      when('act command is invoked with default brain', () => {
        then('it executes the rigid skill with the default brain', async () => {
          const args = [
            'act',
            '--role',
            'tester',
            '--skill',
            'echo.review',
            '--input',
            '{"content":"hello world"}',
          ];
          await program.parseAsync(args, { from: 'user' });

          // verify skill execution was logged
          expect(logSpy).toHaveBeenCalledWith(
            expect.stringContaining(
              'act rigid skill repo=.this/role=tester/skill=echo.review',
            ),
          );
        });
      });

      when('act command is invoked with explicit --brain', () => {
        // the ehmpath test key holds no codex model, so the openai service refuses the call.
        // that refusal is the proof: only the specified brain reaches the openai service
        then(
          'it routes the call to the specified brain from allowlist',
          async () => {
            const args = [
              'act',
              '--role',
              'tester',
              '--skill',
              'echo.review',
              '--brain',
              'openai/codex',
              '--input',
              '{"content":"hello world"}',
            ];
            const error = await getError(() =>
              program.parseAsync(args, { from: 'user' }),
            );

            expect(logSpy).toHaveBeenCalledWith(
              expect.stringContaining(
                'act rigid skill repo=.this/role=tester/skill=echo.review',
              ),
            );
            expect(error?.message).toContain('model_not_found');
            expect(error?.message).toContain('codex');
          },
        );
      });

      when(
        'act command is invoked with --brain repo/slug for an anthropic brain',
        () => {
          // the anthropic slug does not open with its repo, so the flag reads as repo/rest
          then('it executes the rigid skill with the named brain', async () => {
            const args = [
              'act',
              '--role',
              'tester',
              '--skill',
              'echo.review',
              '--brain',
              'anthropic/claude/code/haiku',
              '--input',
              '{"content":"hello world"}',
            ];
            await program.parseAsync(args, { from: 'user' });

            expect(logSpy).toHaveBeenCalledWith(
              expect.stringContaining(
                'act rigid skill repo=.this/role=tester/skill=echo.review',
              ),
            );
          });
        },
      );

      when('act command is invoked with brain not in allowlist', () => {
        then('it throws error about brain not in allowlist', async () => {
          const args = [
            'act',
            '--role',
            'tester',
            '--skill',
            'echo.review',
            '--brain',
            'anthropic/claude',
            '--input',
            '{"content":"hello world"}',
          ];
          const error = await getError(() =>
            program.parseAsync(args, { from: 'user' }),
          );

          expect(error).toBeDefined();
          expect(error?.message).toMatch(/not.*allowlist/i);
        });
      });
    },
  );
});
