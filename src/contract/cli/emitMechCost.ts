import type { Command } from 'commander';

import { asMechCostReadout } from '@src/domain.operations/mech/report/asMechCostReadout';
import { asMechReportHeadNodes } from '@src/domain.operations/mech/report/asMechReportHeadNodes';
import { asMechReportNoneNodes } from '@src/domain.operations/mech/report/asMechReportNoneNodes';
import { getOneMechCost } from '@src/domain.operations/mech/report/getOneMechCost';
import { getOneMechReportSpan } from '@src/domain.operations/mech/report/getOneMechReportSpan';

import { asIsoDurationOfFlag } from './asIsoDurationOfFlag';
import { asMechPickOfFlags } from './asMechPickOfFlags';
import { asRoleRefOfFlag } from './asRoleRefOfFlag';
import { withMechVerb } from './withMechVerb';

/**
 * .what = the flags that say what that report is of, and how it is printed
 */
export interface MechCostFlags {
  role?: string;
  skill?: string;
  trigg?: string;
  since?: string;
  scope?: string;
  output?: string;
}

/**
 * .what = prints each budget beside what was used of it
 * .why = `roles mech cost` prints it, and `roles cost` does too, below a boot's
 */
export const emitMechCost = async ({
  command,
  flags,
}: {
  command: Command;
  flags: MechCostFlags;
}): Promise<void> =>
  withMechVerb({ command, flags }, async (context) => {
    const { gitroot } = context.cli;
    const { scope, now, repo } = context;
    const { skill, trigg } = asMechPickOfFlags(
      { skill: flags.skill, trigg: flags.trigg },
      context.cli,
    );
    const pick = {
      role: asRoleRefOfFlag(
        { raw: flags.role, scope: scope.kind },
        { gitroot },
      ),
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
    const cost = await getOneMechCost(
      { span, pick, scope, now },
      { gitroot, repo },
    );
    return {
      head: '⚡ roles mech cost',
      nodes: [
        ...asMechReportHeadNodes({ scope, span }),
        ...(scope.kind === 'grove' && repo === 'here'
          ? [`budgets = those of ${gitroot}, as they are now`]
          : []),
        ...(cost.mechs.length === 0 ? asMechReportNoneNodes({ scope }) : []),
        ...asMechCostReadout({ cost }, { gitroot }),
      ],
      data: { scope, span, ...cost },
    };
  });
