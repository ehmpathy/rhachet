import type { Command } from 'commander';
import { ConstraintError } from 'helpful-errors';

import type { RoleSkillFound } from '@src/domain.objects/RoleSkill';
import { asRoleFileRunFrame } from '@src/domain.operations/invoke/asRoleFileRunFrame';
import { asRunTargetFromArgs } from '@src/domain.operations/invoke/asRunTargetFromArgs';
import {
  executeInit,
  InitExecutionError,
} from '@src/domain.operations/invoke/executeInit';
import {
  executeSkill,
  SkillExecutionError,
} from '@src/domain.operations/invoke/executeSkill';
import { findUniqueInitExecutable } from '@src/domain.operations/invoke/findUniqueInitExecutable';
import { findUniqueSkillExecutable } from '@src/domain.operations/invoke/findUniqueSkillExecutable';
import { MECH_ENV_KEYS } from '@src/utils/mechEnvKeys';

import { invokeRunList } from './invokeRunList';

/**
 * .what = extracts all args after 'run' command from process.argv
 * .why = captures full arg list for passthrough to skill
 */
const getRawArgsAfterRun = (): string[] => {
  const argv = process.argv;
  const runIdx = argv.indexOf('run');
  if (runIdx === -1) return [];
  return argv.slice(runIdx + 1);
};

/**
 * .what = extracts the args after 'run' from the argv commander parsed
 * .why = the parse may be fed an argv other than process.argv (`parseAsync(args, { from })`),
 *        so the target is read from what commander was handed
 *
 * .note = commander keeps the parsed argv on `rawArgs`, which its typings omit
 *   (commander@14). the cast reads that one field; remove it once the typings declare it
 */
const getRawArgsAfterRunOf = (input: { program: Command }): string[] => {
  const argv = (input.program as Command & { rawArgs?: string[] }).rawArgs;
  if (!argv || argv.length === 0) return getRawArgsAfterRun();
  const runIdx = argv.indexOf('run');
  if (runIdx === -1) return [];
  return argv.slice(runIdx + 1);
};

/**
 * .what = the header line of a skill's run
 * .why = printed before the run, and once more on stderr where it failed
 */
const asSkillRunFrame = (input: { skill: RoleSkillFound }): string =>
  asRoleFileRunFrame({
    dir: 'skills',
    slugRepo: input.skill.repo,
    slugRole: input.skill.role,
    slug: input.skill.slug,
  });

/**
 * .what = the header of a run, on stdout; none inside a hook
 * .why = a hook's stdout is its verdict, and claude reads a json there only where naught is ahead of it. its
 *   dispatcher has named the hook by then (F253)
 *
 */
const emitRunFrame = (input: {
  frame: string;
  askedBy: 'caller' | 'hook';
}): void => {
  if (input.askedBy === 'hook') return;
  console.log(``);
  console.log(input.frame);
  console.log(``);
};

/**
 * .what = who asked for this run: a hook of a brain's, or any other caller
 * .why = a hook's words reach a brain by its dispatcher, so the two are told differently
 *
 * .note = the module that says so is loaded only where the name is set, so that no other `rhx` pays for it
 * .note = `require` has no type of its own, so the cast names the very module it loads
 */
const getOneRunAsker = (): 'caller' | 'hook' => {
  if (!process.env[MECH_ENV_KEYS.hook]) return 'caller';
  const { getOneHookOfInvoker } =
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    require('@src/domain.operations/mech/invocation/getOneHookOfInvoker') as typeof import('@src/domain.operations/mech/invocation/getOneHookOfInvoker');
  return getOneHookOfInvoker().hook === null ? 'caller' : 'hook';
};

/**
 * .what = performs run via init-mode (execute init from .agent/)
 * .why = discovers and executes init scripts from .agent/ directories
 */
const performRunViaInitMode = (input: {
  opts: { init: string; repo?: string; role?: string };
}): void => {
  // discover init via .agent/ dirs
  const init = findUniqueInitExecutable({
    slugRepo: input.opts.repo,
    slugRole: input.opts.role,
    slugInit: input.opts.init,
  });

  // log which init will run
  emitRunFrame({
    frame: asRoleFileRunFrame({ ...init, dir: 'inits' }),
    askedBy: getOneRunAsker(),
  });

  // get all args after 'run' for passthrough
  const rawArgs = getRawArgsAfterRun();

  // execute with all args passed through
  executeInit({ init, args: rawArgs });
};

/**
 * .what = performs run via command-mode (shell skill discovery)
 * .why = discovers and executes shell skills from .agent/ directories
 */
const performRunViaCommandMode = (input: {
  opts: { skill: string; repo?: string; role?: string };
}): void => {
  // discover skill via .agent/ dirs
  const askedBy = getOneRunAsker();
  const skill = findUniqueSkillExecutable({
    slugRepo: input.opts.repo,
    slugRole: input.opts.role,
    slugSkill: input.opts.skill,
    askedBy,
  });

  // log which skill will run
  emitRunFrame({ frame: asSkillRunFrame({ skill }), askedBy });

  // get all args after 'run' for passthrough
  const rawArgs = getRawArgsAfterRun();

  // execute with all args passed through
  executeSkill({ skill, args: rawArgs });
};

/**
 * .what = prints help treestruct to stdout
 * .why = provides discoverable command reference
 */
const emitHelpOutput = (): void => {
  console.log(`🪨 rhx [command] [...args]`);
  console.log(`   ├─ commands`);
  console.log(`   │  ├─ [skill]     run a skill (default)`);
  console.log(`   │  ├─ list        show available skills`);
  console.log(
    `   │  ├─ get         show what runs at an address, how it went last, and what stops it`,
  );
  console.log(
    `   │  ├─ set         send an event to a sock, or have one that failed run again`,
  );
  console.log(`   │  ├─ del         be told no more of an event that failed`);
  console.log(
    `   │  ├─ roles       manage what each role here has (link, init, boot, cost, skills, triggs, mech)`,
  );
  console.log(`   │  ├─ keyrack     manage credentials`);
  console.log(
    `   │  ├─ enroll      enroll a brain cli as a managed, addressable clone`,
  );
  console.log(`   │  ├─ actor       inspect enrolled actor identities`);
  console.log(`   │  ├─ clone       reach and inspect enrolled clones`);
  console.log(`   │  └─ upgrade     upgrade rhachet`);
  console.log(`   └─ options`);
  console.log(
    `      ├─ --skill X   run skill by name (required, or use positional)`,
  );
  console.log(`      ├─ --init X    run init by name`);
  console.log(`      ├─ --repo X    filter to specific repo`);
  console.log(`      └─ --role X    filter to specific role`);
  console.log(``);
  console.log(`ref: https://github.com/ehmpathy/rhachet#readme`);
};

/**
 * .what = adds the "run" command to the CLI
 * .why = discovers and executes solid skills (deterministic, no brain)
 */
export const invokeRun = ({ program }: { program: Command }): void => {
  const runCommand = program
    .command('run')
    .description('run a solid skill (deterministic, no brain)')
    .option('-s, --skill <slug>', 'the skill to execute')
    .option('-i, --init <slug>', 'the init to execute')
    .option('--repo <slug>', 'filter to specific repo')
    .option('-r, --role <slug>', 'filter to specific role')
    .option('--attempts <int>', 'not supported for run command')
    .option('-h, --help', 'show help')
    .helpOption(false) // disable built-in --help so it passes through to skills
    .enablePositionalOptions() // options after subcommand name belong to subcommand
    .passThroughOptions() // stop parse at subcommand, pass options to it
    .allowUnknownOption(true)
    .allowExcessArguments(true) // positional args pass through to skills
    .action(
      (optsParsed: {
        skill?: string;
        init?: string;
        repo?: string;
        role?: string;
        attempts?: string;
        help?: boolean;
      }) => {
        // the target and its filters come from the args, so a short flag after the skill
        //   name reaches the skill rather than run (`rhx rmsafe -r <dir>`)
        const target = asRunTargetFromArgs({
          args: getRawArgsAfterRunOf({ program }),
        });
        const opts = {
          ...optsParsed,
          skill: target.skill ?? undefined,
          init: target.init ?? undefined,
          repo: target.repo ?? undefined,
          role: target.role ?? undefined,
        };
        // handle help request (only if no skill/init specified — otherwise --help passes through to the skill)
        if (opts.help && !opts.skill && !opts.init) return emitHelpOutput();

        // validate --attempts is not used with run
        if (opts.attempts)
          ConstraintError.throw(
            '--attempts is not supported for "run" (solid skills are deterministic). use "act --skill --attempts" for a rigid skill.',
            { attempts: opts.attempts },
          );

        // determine mode
        const isInitMode = !!opts.init;
        const isCommandMode = !!opts.skill;

        // 🔧 init-mode: run init from .agent/
        if (isInitMode) {
          try {
            return performRunViaInitMode({
              opts: { init: opts.init!, repo: opts.repo, role: opts.role },
            });
          } catch (error) {
            // handle init failures cleanly without stack trace
            if (error instanceof InitExecutionError) {
              // print header + status to stderr (so it shows when stdout hidden)
              const init = findUniqueInitExecutable({
                slugRepo: opts.repo,
                slugRole: opts.role,
                slugInit: opts.init!,
              });
              console.error(``);
              console.error(asRoleFileRunFrame({ ...init, dir: 'inits' }));
              if (error.exitCode === 2) {
                console.error(`   └─ ✋ blocked by constraints`);
              } else {
                console.error(`   └─ 💥 failed with an error`);
              }
              console.error(``);
              if (error.stderr) console.error(error.stderr);
              process.exit(error.exitCode);
            }
            throw error;
          }
        }

        // 🐚 command-mode: discover and execute shell skill
        if (isCommandMode) {
          try {
            return performRunViaCommandMode({
              opts: { skill: opts.skill!, repo: opts.repo, role: opts.role },
            });
          } catch (error) {
            // handle skill failures cleanly without stack trace
            if (error instanceof SkillExecutionError) {
              // print header + status to stderr (so it shows when stdout hidden)
              if (error.how === 'ended') {
                const skill = findUniqueSkillExecutable({
                  slugRepo: opts.repo,
                  slugRole: opts.role,
                  slugSkill: opts.skill!,
                  askedBy: getOneRunAsker(),
                });
                console.error(``);
                console.error(asSkillRunFrame({ skill }));
                if (error.exitCode === 2) {
                  console.error(`   └─ ✋ blocked by constraints`);
                } else {
                  console.error(`   └─ 💥 failed with an error`);
                }
                console.error(``);
              }
              if (error.stderr) console.error(error.stderr);

              // one that rhachet stopped or refused did not fail by itself, so its own words come last and lead with why
              if (error.said) process.stderr.write(error.said);
              process.exit(error.exitCode);
            }
            throw error;
          }
        }

        // neither mode specified
        ConstraintError.throw(
          '--skill or --init is required (e.g., --skill test.speed or --init setup.claude)',
          { opts },
        );
      },
    );

  // register list subcommand
  invokeRunList({ runCommand });
};
