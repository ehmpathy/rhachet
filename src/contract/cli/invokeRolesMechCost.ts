import type { Command } from 'commander';

import { asMechCostReadout } from '@src/domain.operations/mech/report/asMechCostReadout';
import {
  asMechReportHeadNodes,
  asMechReportNoneNodes,
} from '@src/domain.operations/mech/report/asMechReportHeadNodes';
import { getOneMechCost } from '@src/domain.operations/mech/report/getOneMechCost';
import { getOneMechReportSpan } from '@src/domain.operations/mech/report/getOneMechReportSpan';

import { asIsoDurationOfFlag } from './asIsoDurationOfFlag';
import { asMechPickOfFlags } from './asMechPickOfFlags';
import { asRoleRefOfFlag } from './asRoleRefOfFlag';
import { withMechVerb } from './withMechVerb';

export interface CostFlags {
  role?: string;
  skill?: string;
  trigg?: string;
  since?: string;
  scope?: string;
  output?: string;
}

/**
 * .what = adds `roles mech cost`: each budget beside what was used of it
 * .why = a budget is moved toward a figure, never by a guess (usecase 17)
 */
export const invokeRolesMechCost = (input: { mechCommand: Command }): void => {
  const command = input.mechCommand;
  command
    .command('cost')
    .description('what each skill used, beside its budget, and what to look at')
    .option('--role <role>', 'its bare name, or <repo>/<role>')
    .option('--skill <skill>', 'its bare name, or its whole address')
    .option(
      '--trigg <trigg>',
      'call, hook://brain.<event>, cron://<period>, or sock://<address>',
    )
    .option('--since <span>', 'how far back, as PT1H or P30D', 'P7D')
    .option('--scope <tree|grove>', 'this worktree, or every one on the box')
    .option('--output <tree|json>', 'for a person, or for a machine', 'tree')
    .addHelpText(
      'after',
      '\nexample\n  $ rhx roles mech cost --skill git.commit.set --since P7D\n',
    )
    .action(async (flags: CostFlags) => emitMechCost({ command, flags }));
};

/**
 * .what = prints that report; `roles cost` prints it too, below a boot's
 */
export const emitMechCost = async ({
  command,
  flags,
}: {
  command: Command;
  flags: CostFlags;
}): Promise<void> =>
  withMechVerb({ command, flags }, async (context) => {
    const { gitroot } = context.cli;
    const { scope, now, repo } = context;
    const { skill, trigg } = asMechPickOfFlags(
      { skill: flags.skill, trigg: flags.trigg },
      context.cli,
    );
    const pick = {
      role: asRoleRefOfFlag({ raw: flags.role, scope }, { gitroot }),
      skill,
      trigg,
    };
    const span = getOneMechReportSpan({
      span:
        asIsoDurationOfFlag({
          flag: '--since',
          raw: flags.since,
          sample: 'P7D',
        }) ?? 'P7D',
      now,
    });
    const tree = scope === 'tree' ? context.tree : null;
    const cost = await getOneMechCost({ span, pick, tree }, { gitroot, repo });
    const of = { tree: tree?.tree ?? null };
    return {
      head: '⚡ roles mech cost',
      nodes: [
        ...asMechReportHeadNodes({ ...of, span }),
        ...(tree === null && repo === 'here'
          ? [`budgets = those of ${gitroot}, as they are now`]
          : []),
        ...(cost.mechs.length === 0 ? asMechReportNoneNodes(of) : []),
        ...asMechCostReadout({ cost }, { gitroot }),
      ],
      data: { scope, tree: of.tree, span, ...cost },
    };
  });
