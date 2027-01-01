import type { Command } from 'commander';

import { emitMechCost, type MechCostFlags } from './emitMechCost';

/**
 * .what = adds `roles mech cost`: each budget beside what was used of it
 * .why = a budget is moved toward a figure, never by a guess (usecase 17)
 */
export const invokeRolesMechCost = (input: { mechCommand: Command }): void => {
  const command = input.mechCommand;
  command
    .command('cost')
    .description(
      'what each skill used, beside its budget, and which budgets to change',
    )
    .option('--role <role>', 'its bare name, or <repo>/<role>')
    .option('--skill <skill>', 'its bare name, or its whole address')
    .option(
      '--trigg <trigg>',
      'call, hook://brain.<event>, cron://<period>, or sock://<stream>',
    )
    .option('--since <span>', 'how far back, as PT1H or P30D', 'P7D')
    .option(
      '--scope <tree|grove>',
      'this worktree, or every one on the box (default: "tree")',
    )
    .option('--output <tree|json>', 'for a person, or for a machine', 'tree')
    .addHelpText(
      'after',
      '\nexample\n  $ rhx roles mech cost --skill git.commit.set --since P7D\n',
    )
    .action(async (flags: MechCostFlags) => emitMechCost({ command, flags }));
};
