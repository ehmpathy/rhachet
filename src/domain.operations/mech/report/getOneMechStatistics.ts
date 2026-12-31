import { daoMechLedger } from '@src/access/daos/daoMechLedger';
import type { MechWatchCost } from '@src/domain.objects/mech/MechWatchCost';

import {
  genMechStatisticsTally,
  type MechStatisticsBy,
  type MechStatisticsOf,
} from './genMechStatisticsTally';
import {
  genMechSumsTally,
  type MechDirFill,
  type MechSumFill,
} from './genMechSumsTally';
import { genMechWatchTally } from './genMechWatchTally';
import type { MechReportSpan } from './getOneMechReportSpan';

/**
 * .what = who spent what over a span, who filled each sum, and what the watch itself spent
 */
export interface MechStatistics {
  ranked: MechStatisticsOf[];
  keptUp: { skill: string; cpuMs: number }[];
  fills: MechSumFill[];
  dirs: MechDirFill[];
  watch: MechWatchCost;
}

/**
 * .what = the ledger of a span, read once → each of those
 * .why = a ledger may be a GiB, so one report reads it one time
 */
export const getOneMechStatistics = async (input: {
  by: MechStatisticsBy;
  span: MechReportSpan;

  /** null for every worktree on the box */
  tree: { tree: string; tree8: string } | null;

  /** how many cpus this box has */
  cores: number;
}): Promise<MechStatistics> => {
  const { by, span, tree, cores } = input;
  const statistics = genMechStatisticsTally({ by });
  const sums = genMechSumsTally({ tree });
  const watch = genMechWatchTally();
  await daoMechLedger.get.all(
    {
      since: span.since,
      until: span.until,
      tree: tree && { path: tree.tree, tree8: tree.tree8 },
      reach: 'own-or-sums',
    },
    (record) => {
      sums.add(record);
      if (tree && record.tree !== tree.tree && record.tree !== tree.tree8)
        return;
      statistics.add(record);
      watch.add(record);
    },
  );
  return {
    ...statistics.get(),
    fills: sums.fills(),
    dirs: sums.dirs(),
    watch: watch.get({ cores, span: span.span }),
  };
};
