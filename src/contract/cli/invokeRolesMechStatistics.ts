import type { Command } from 'commander';
import { ConstraintError } from 'helpful-errors';

import type { ContextCli } from '@src/domain.objects/ContextCli';
import { asSkillAddress } from '@src/domain.operations/mech/address/asSkillAddress';
import { getAllMechsOfRepo } from '@src/domain.operations/mech/budget/getAllMechsOfRepo';
import { genMechTreeDir } from '@src/domain.operations/mech/invocation/genMechTreeDir';
import { asMechQuarantineReadout } from '@src/domain.operations/mech/quarantine/asMechQuarantineReadout';
import { getAllMechQuarantinesSeen } from '@src/domain.operations/mech/quarantine/getAllMechQuarantinesSeen';
import {
  asMechReportHeadNodes,
  asMechReportNoneNodes,
} from '@src/domain.operations/mech/report/asMechReportHeadNodes';
import { asMechStatisticsReadout } from '@src/domain.operations/mech/report/asMechStatisticsReadout';
import {
  MECH_STATISTICS_BY,
  type MechStatisticsBy,
} from '@src/domain.operations/mech/report/genMechStatisticsTally';
import { getOneMechReportSpan } from '@src/domain.operations/mech/report/getOneMechReportSpan';
import { getOneMechStatistics } from '@src/domain.operations/mech/report/getOneMechStatistics';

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
    .option('--scope <tree|grove>', 'this worktree, or every one on the box')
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
          const tree = scope === 'tree' ? context.tree : null;
          const statistics = await getOneMechStatistics({
            by,
            span,
            tree,
            cores: availableParallelism(),
          });

          // a box with no runtime dir has no markers, and has a ledger all the same
          const dir = genMechTreeDir({ gitroot: cli.gitroot });
          const quarantined = dir
            ? getAllMechQuarantinesSeen(
                { pick: { skill: null, trigg: null, clone: null }, scope, now },
                { tree: dir },
              )
            : [];
          const keepers =
            repo === 'none' ? [] : await getAllKeepersHere({}, cli);
          const of = { tree: tree?.tree ?? null };
          return {
            head: `⚡ roles mech statistics --by ${by}`,
            nodes: [
              ...asMechReportHeadNodes({ ...of, span }),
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
                ? asMechReportNoneNodes(of)
                : asMechStatisticsReadout({ by, statistics, keepers })),
            ],
            data: {
              scope,
              tree: of.tree,
              span,
              by,
              quarantined,
              keepers,
              ...statistics,
            },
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
    hint: `use one of ${MECH_STATISTICS_BY.join(', ')}`,
  });
};

const getAllKeepersHere = async (
  _input: Record<string, never>,
  context: ContextCli,
): Promise<string[]> => {
  const { roles } = await getAllMechsOfRepo({}, context);
  return roles.flatMap(({ mechs }) =>
    mechs.skills.flatMap((one) =>
      one.keeper
        ? [asSkillAddress({ repo: one.repo, role: one.role, skill: one.slug })]
        : [],
    ),
  );
};
