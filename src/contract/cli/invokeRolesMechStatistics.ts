import type { Command } from 'commander';
import { ConstraintError } from 'helpful-errors';

import { getAllMechsOfRepo } from '@src/domain.operations/mech/budget/getAllMechsOfRepo';
import { asMechQuarantineReadout } from '@src/domain.operations/mech/quarantine/asMechQuarantineReadout';
import { getAllMechQuarantinesSeen } from '@src/domain.operations/mech/quarantine/getAllMechQuarantinesSeen';
import { asMechReportHeadNodes } from '@src/domain.operations/mech/report/asMechReportHeadNodes';
import { asMechReportNoneNodes } from '@src/domain.operations/mech/report/asMechReportNoneNodes';
import { asMechStatisticsReadout } from '@src/domain.operations/mech/report/asMechStatisticsReadout';
import {
  MECH_STATISTICS_BY,
  type MechStatisticsBy,
} from '@src/domain.operations/mech/report/genMechStatisticsTally';
import { getAllMechCallNodes } from '@src/domain.operations/mech/report/getAllMechCallNodes';
import { getAllMechKeepersOfRoles } from '@src/domain.operations/mech/report/getAllMechKeepersOfRoles';
import { getOneMechReportSpan } from '@src/domain.operations/mech/report/getOneMechReportSpan';
import { getOneMechStatistics } from '@src/domain.operations/mech/report/getOneMechStatistics';
import { genMechTreeDir } from '@src/domain.operations/mech/tree/genMechTreeDir';

import { availableParallelism } from 'node:os';
import { asIsoDurationOfFlag } from './asIsoDurationOfFlag';
import { withMechVerb } from './withMechVerb';

/**
 * .what = adds `roles mech statistics`: who spent the most, and what the watch itself cost
 * .why = whoever finds the box slow asks who spent it, and starts from the most
 */
export const invokeRolesMechStatistics = (input: {
  mechCommand: Command;
}): void => {
  const command = input.mechCommand;
  command
    .command('statistics')
    .description('who spent the most, and what the watch itself cost')
    .option('--by <skill|trigg|clone|role>', 'whom to rank', 'skill')
    .option('--since <span>', 'how far back, as PT1H or P30D', 'PT24H')
    .option(
      '--scope <tree|grove>',
      'this worktree, or every one on the box (default: "tree")',
    )
    .option('--output <tree|json>', 'for a person, or for a machine', 'tree')
    .addHelpText(
      'after',
      '\nexample\n  $ rhx roles mech statistics --by clone --since PT24H\n',
    )
    .action(
      async (flags: {
        by?: string;
        since?: string;
        scope?: string;
        output?: string;
      }) =>
        withMechVerb({ command, flags }, async (context) => {
          const { scope, now, repo, cli } = context;
          const by = asStatisticsBy({ raw: flags.by });
          const span = getOneMechReportSpan({
            span:
              asIsoDurationOfFlag({
                flag: '--since',
                raw: flags.since,
                sample: 'PT24H',
              }) ?? 'PT24H',
            now,
          });
          const { roles } =
            repo === 'none' ? { roles: [] } : await getAllMechsOfRepo({}, cli);
          const statistics = await getOneMechStatistics({
            by,
            span,
            scope,
            now,
            keepers: getAllMechKeepersOfRoles({ roles }),
            cores: availableParallelism(),
          });

          // a box with no runtime dir has no markers, and has a ledger all the same
          const dir = genMechTreeDir({ gitroot: cli.gitroot });
          const quarantined = dir
            ? getAllMechQuarantinesSeen(
                {
                  pick: { skill: null, trigg: null, clone: null },
                  scope: scope.kind,
                  now,
                },
                { tree: dir },
              )
            : [];
          return {
            head: `⚡ roles mech statistics --by ${by}`,
            nodes: [
              ...asMechReportHeadNodes({ scope, span }),
              ...(quarantined.length > 0
                ? [
                    {
                      text: `${quarantined.length} quarantined`,
                      below: quarantined.flatMap((seen) => [
                        asMechQuarantineReadout({ seen, now }),
                      ]),
                    },
                  ]
                : []),
              ...(statistics.ranked.length === 0
                ? asMechReportNoneNodes({ scope })
                : []),

              // one may be alive, or kept up, all of a span that has none on record
              ...([statistics.alive, statistics.ranked, statistics.keptUp].some(
                (found) => found.length > 0,
              )
                ? asMechStatisticsReadout({
                    by,
                    statistics,
                    scope: scope.kind,
                    now,
                  })
                : []),
              ...getAllMechCallNodes(
                {
                  skills: [
                    ...statistics.alive.flatMap(({ skill }) => [skill]),
                    ...statistics.ranked.flatMap(({ parts }) =>
                      parts.flatMap(({ skill }) => [skill]),
                    ),
                    ...statistics.filled.flatMap(({ ran, dirs }) =>
                      [...ran, ...dirs].flatMap(({ skill }) => [skill]),
                    ),
                  ],
                },
                { tree: cli.gitroot },
              ),
            ],
            data: { scope, span, by, quarantined, ...statistics },
          };
        }),
    );
};

const asStatisticsBy = (input: {
  raw: string | undefined;
}): MechStatisticsBy => {
  if (input.raw === undefined) return 'skill';
  const found = MECH_STATISTICS_BY.find((one) => one === input.raw);
  if (found) return found;
  throw new ConstraintError(`unknown --by "${input.raw}"`, {
    by: input.raw,
    hint: `use one of ${MECH_STATISTICS_BY.join(', ')}`,
  });
};
