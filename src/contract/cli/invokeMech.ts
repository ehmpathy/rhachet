import type { Command } from 'commander';
import { ConstraintError } from 'helpful-errors';
import { now as getNow } from 'iso-time';

import { ContextCli, genContextCli } from '@src/domain.objects/ContextCli';
import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';

import { once } from 'node:events';
import { closeSync, existsSync, readFileSync, writeSync } from 'node:fs';
import { join, relative } from 'node:path';

/**
 * .what = adds `mech compile`: every manifest here → the flat file that the gate reads; and `mech settle`:
 *   the strikes, markers, and records that a gate left owed; `mech admit` and `mech cures`: may a hook run,
 *   and does a denial of ours stand; `mech slice` and `mech relay`: the nodes that systemd keeps, for a keeper;
 *   `mech wake`: a timer of a cron came round; and `mech notices` and `mech words`: what a clone is to be told,
 *   and all that one stop has to say, as one json
 * .why = the gate has a millisecond, and reads no yaml and takes no lock. so it asks for the first where a
 *   source has changed, and for the second where an invocation broke a rule. the hook dispatcher is bash, and
 *   asks `admit` and `cures` where it has a marker, or a guard that broke, and the last two at a boot or a stop
 *
 * .note = rhachet's own, so no help lists it: an edit binds the next invocation with no command at all
 * .note = a fault in a manifest never fails it (`[i020]`): what is sound is written, each fault is told
 * .note = what it does is loaded as it runs, so a boot, by this same binary, loads none of it
 */
export const invokeMech = ({ program }: { program: Command }): void => {
  const mechCommand = program
    .command('mech', { hidden: true })
    .description("rhachet's own steps for the mechs of a repo");

  mechCommand
    .command('compile')
    .description('write the budgets of this repo anew, for the gate')
    .action(async () => {
      const context = await genContextCli({ cwd: process.cwd() });

      // a dir with no roles has no mechs, and gets no cache of them
      if (!existsSync(join(context.gitroot, '.agent'))) {
        console.log('⚡ mech compile');
        console.log('   └─ no `.agent` dir here, so there is no mech');
        return;
      }
      const { setMechBudgetsFile } = await import(
        '@src/domain.operations/mech/budget/setMechBudgetsFile'
      );
      const { asMechFaultsTree } = await import(
        '@src/domain.operations/mech/manifest/asMechFaultsTree'
      );
      const { path, faults } = await setMechBudgetsFile({}, context);
      console.log('⚡ mech compile');
      for (const line of [
        `   ${faults.length ? '├' : '└'}─ ${relative(context.gitroot, path)}`,
        ...asMechFaultsTree({ faults }),
      ])
        console.log(line);
    });

  // no walk up to a git root here: a gate starts it in the worktree itself, which may be gone from git by then
  mechCommand
    .command('settle')
    .description('pay what a gate left owed, a job per line of stdin')
    .action(async () => {
      const { genMechTreePlaces } = await import(
        '@src/domain.operations/mech/invocation/genMechTreePlaces'
      );
      const { execMechSettle } = await import(
        '@src/domain.operations/mech/invocation/execMechSettle'
      );
      const { exit } = await execMechSettle(
        { text: readFileSync(0, 'utf8') },
        {
          places: genMechTreePlaces({ gitroot: process.cwd() }),
          tell: tellAtOnce,
          warn: (text) => process.stderr.write(text),
        },
      );
      process.exitCode = exit;
    });

  // systemd asks this one. what a skill of it prints, and what we say of it, are the journal's
  mechCommand
    .command('wake')
    .description(
      'meet a tick of a cron, or answer whoever sent to a sock, and run what is owed',
    )
    .requiredOption(
      '--trigg <address>',
      'the cron or the sock, as `cron://PT1H`',
    )
    .option('--trigg8 <name>', 'which one on that address')
    .requiredOption('--tree <path>', 'the worktree it is of')
    .option(
      '--for <recipient>',
      'one pair of a sock alone: a clone by its serial, or `tree`',
    )
    .option('--sent <word>', 'why that pair is looked at', 'event')
    .action(
      async (options: {
        trigg: string;
        trigg8?: string;
        tree: string;
        for?: string;
        sent: string;
      }) => {
        const { execMechWake } = await import(
          '@src/domain.operations/mech/triggs/execMechWake'
        );
        const { genLineConnOfStdin } = await import(
          '@src/infra/socket/genLineConnOfStdin'
        );
        const { MECH_BUILTIN_LIMITS } = await import(
          '@src/domain.objects/mech/MECH_BUILTIN_LIMITS'
        );
        const { asQuantCount } = await import('@src/infra/quant/asQuantCount');
        const { sockReplyWait, sockEventSize } = MECH_BUILTIN_LIMITS.socks;
        const { exit } = await execMechWake(
          {
            trigg: options.trigg,
            trigg8: options.trigg8 ?? null,
            tree: options.tree,
            pair:
              options.for === undefined
                ? null
                : { for: options.for, sent: options.sent },
          },
          {
            getNow,
            genConn: () =>
              genLineConnOfStdin({
                wait: sockReplyWait,

                // `for <serial> ` may come before it
                sizeMost: asQuantCount({ quant: sockEventSize }) + 100,
              }),
            tell: (said) => writeSync(2, said),
          },
        );

        // a sender that never sent its line would keep this process up. it is for bun: node waits for a read to end
        process.exit(exit);
      },
    );

  // a gate asks these two, where a role has a keeper: systemd keeps the nodes there, and the gate asks it naught
  mechCommand
    .command('slice')
    .description('have slices of the sums here up, with their caps')
    .requiredOption('--slice <name...>', 'each slice, by its name')
    .action(async (options: { slice: string[] }) => {
      const { setMechSumSlices } = await import(
        '@src/domain.operations/mech/sum/setMechSumSlices'
      );
      const { asPathWithoutMechRefuse } = await import(
        '@src/domain.operations/mech/invocation/asPathWithoutMechRefuse'
      );
      await setMechSumSlices(
        { gitroot: process.cwd(), slices: options.slice },
        { path: asPathWithoutMechRefuse({ path: process.env['PATH'] ?? '' }) },
      );
    });
  mechCommand
    .command('relay')
    .description(
      'beside one invocation of a keeper: its box, and what stands in for each engine. it is over as stdin is',
    )
    .requiredOption('--skill <address>', 'the keeper')
    .requiredOption('--trigg <address>', 'what it was invoked by')
    .option('--clone <serial>', 'the clone it is of')
    .option('--slice <name...>', 'each slice of its sums that is to be made')
    .action(
      async (options: {
        skill: string;
        trigg: string;
        clone?: string;
        slice?: string[];
      }) => {
        const { genContextMechKeeper } = await import(
          '@src/domain.operations/mech/keepers/genContextMechKeeper'
        );
        const { execMechKeeperRelay } = await import(
          '@src/domain.operations/mech/keepers/execMechKeeperRelay'
        );
        const { asMechKeeperRelayLine } = await import(
          '@src/domain.operations/mech/keepers/asMechKeeperRelayLine'
        );
        const { MECH_KEEPER_ENGINES } = await import(
          '@src/domain.operations/mech/keepers/engines/MECH_KEEPER_ENGINES'
        );
        const over = once(process.stdin.resume(), 'end').then(() => getNow());
        const keeper = genContextMechKeeper({ gitroot: process.cwd() });
        if (!keeper)
          throw new ConstraintError('no box can be made here', {
            hint: 'it needs $XDG_RUNTIME_DIR, and a systemd of this person’s own',
          });
        await execMechKeeperRelay(
          {
            skill: options.skill,
            trigg: options.trigg,
            clone: options.clone ?? null,
            sums: options.slice ?? [],
            now: getNow(),
          },
          {
            keeper,
            engines: MECH_KEEPER_ENGINES,
            tell: (said) => writeSync(1, asMechKeeperRelayLine({ said })),
            over,
          },
        );

        // an engine that never answered would keep this process up
        process.exit(0);
      },
    );

  // the hook dispatcher asks these two, in the worktree itself, and waits 3 s on either at most
  mechCommand
    .command('admit')
    .description('may this hook run? asked where no gate can say')
    .requiredOption('--skill <address>', 'the address of what it runs')
    .requiredOption('--trigg <address>', 'the event it is on')
    .requiredOption('--invoke <command>', 'its command, as its role wrote it')
    .requiredOption('--role <repo/role>', 'the role that wrote it')
    .option('--clone <serial>', 'the clone it is of')
    .action(
      async (options: {
        skill: string;
        trigg: string;
        invoke: string;
        role: string;
        clone?: string;
      }) => {
        const { genMechTreePlaces } = await import(
          '@src/domain.operations/mech/invocation/genMechTreePlaces'
        );
        const { setMechInvocationTurnedAway } = await import(
          '@src/domain.operations/mech/invocation/setMechInvocationTurnedAway'
        );
        const { asRoleRefOfSlashed } = await import(
          '@src/domain.operations/mech/address/asRoleRefOfSlashed'
        );
        const role = asRoleRefOfSlashed({ slashed: options.role });
        const event = /^hook:\/\/(.+)$/.exec(options.trigg)?.[1];
        if (!role || !event)
          throw new ConstraintError('it answers for a hook of a role alone', {
            role: options.role,
            trigg: options.trigg,
            hint: '--role <repo>/<role> --trigg hook://brain.<event>',
          });
        const turned = setMechInvocationTurnedAway(
          {
            skill: options.skill,
            trigg: {
              kind: 'hook',
              address: `hook://${event}`,
              invoke: options.invoke,
              role,
              hook: 'guard',
              timeout: null,
              within: null,
              dir: null,
            },
            clone: options.clone ?? null,
            now: getNow(),
          },
          genMechTreePlaces({ gitroot: process.cwd() }),
        );
        if (!turned) return;
        tellAtOnce(turned.said);
        process.exitCode = 2;
      },
    );

  mechCommand
    .command('cures')
    .description(
      'does a tool call only mend the guards that failed? exit 0 = it does, 2 = it does not. the call is on stdin',
    )
    .requiredOption('--trigg <address>', 'the event they are on')
    .requiredOption(
      '--guard <address=went...>',
      'each guard that failed, and how it went: `<address>=broke`, `<address>=refused quarantined`',
    )
    .option('--clone <serial>', 'the clone whose call it is')
    .action(
      async (options: { trigg: string; guard: string[]; clone?: string }) => {
        const { genMechTreePlaces } = await import(
          '@src/domain.operations/mech/invocation/genMechTreePlaces'
        );
        const { getOneMechCureAnswer } = await import(
          '@src/domain.operations/mech/quarantine/getOneMechCureAnswer'
        );
        const gitroot = process.cwd();
        const answer = await getOneMechCureAnswer(
          {
            json: readFileSync(0, 'utf8'),

            // an address has a `=` of its own, and how it went has none
            guards: options.guard.flatMap((text) => {
              const [, skill, went] = /^(.*)=([^=]*)$/.exec(text) ?? [];
              return skill && went ? [{ skill, went }] : [];
            }),
            trigg: options.trigg,
            clone: options.clone ?? null,
          },
          {
            cli: new ContextCli({ cwd: gitroot, gitroot }),
            runtime: genMechTreePlaces({ gitroot }).runtime,
          },
        );
        if (answer.denial === 'lifted') return;
        tellAtOnce(answer.text);
        process.exitCode = 2;
      },
    );

  // and these two, at a boot and at a stop
  mechCommand
    .command('notices')
    .description(
      'what this clone is to be told, left in files for the dispatcher. the event is on stdin',
    )
    .requiredOption(
      '--trigg <address>',
      'the event, `hook://brain.onBoot` or `hook://brain.onStop`',
    )
    .requiredOption('--into <path>', 'where, less the last word of each name')
    .option('--manifest <path>', 'the manifest of hooks the dispatcher has')
    .option('--clone <serial>', 'the clone that is told')
    .action(
      async (options: {
        trigg: string;
        into: string;
        manifest?: string;
        clone?: string;
      }) => {
        const { trigg } = options;
        if (trigg !== 'hook://brain.onBoot' && trigg !== 'hook://brain.onStop')
          throw new ConstraintError('it tells at a boot, and at a stop', {
            trigg,
            hint: '--trigg hook://brain.onBoot, or --trigg hook://brain.onStop',
          });
        const { genMechTreePlaces } = await import(
          '@src/domain.operations/mech/invocation/genMechTreePlaces'
        );
        const { asPathWithoutMechRefuse } = await import(
          '@src/domain.operations/mech/invocation/asPathWithoutMechRefuse'
        );
        const { execMechNotices } = await import(
          '@src/domain.operations/mech/notices/execMechNotices'
        );
        const gitroot = process.cwd();
        await execMechNotices(
          {
            trigg,
            clone: options.clone ?? null,
            payload: readFileSync(0, 'utf8'),
            into: options.into,
          },
          {
            cli: new ContextCli({ cwd: gitroot, gitroot }),
            places: genMechTreePlaces({ gitroot }),
            path: asPathWithoutMechRefuse({ path: process.env['PATH'] ?? '' }),
            platform: process.platform,
            manifest: options.manifest ?? null,
            getNow,
          },
        );
      },
    );

  mechCommand
    .command('words')
    .description(
      'all that was said at one stop, as the one json that claude reads',
    )
    .option('--refused <path>', 'the words of each that refused by its exit')
    .option('--crashed <path>', 'a line of each hook that crashed')
    .option('--json <path...>', 'what each that answered in json printed')
    .option('--person <path>', 'our words for the person at the terminal')
    .action(
      async (options: {
        refused?: string;
        crashed?: string;
        json?: string[];
        person?: string;
      }) => {
        const { genMechTreePlaces } = await import(
          '@src/domain.operations/mech/invocation/genMechTreePlaces'
        );
        const { execMechWords } = await import(
          '@src/domain.operations/mech/notices/execMechWords'
        );
        await execMechWords(
          {
            refused: options.refused ?? null,
            crashed: options.crashed ?? null,
            jsons: options.json ?? [],
            person: options.person ?? null,
          },
          {
            places: genMechTreePlaces({ gitroot: process.cwd() }),
            tell: tellAtOnce,
            getNow,
          },
        );
      },
    );
};

/**
 * .what = the whole of what stdout is told, and its end: whoever reads it waits no longer
 *
 * .note = a reader that has gone takes no word. what is owed is paid all the same
 */
const tellAtOnce = (text: string): void => {
  try {
    const bytes = Buffer.from(text, 'utf8');
    let written = 0;
    while (written < bytes.length)
      written += writeSync(1, bytes.subarray(written));
    closeSync(1);
  } catch (error) {
    if (asErrnoCode({ error }) !== 'EPIPE') throw error;
  }
};
