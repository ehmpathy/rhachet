import type { IsoDuration, IsoTimeStamp } from 'iso-time';

import { daoMechLedger } from '@src/access/daos/daoMechLedger';
import { isMechRecordInScope } from '@src/access/daos/daoMechLedger/isMechRecordInScope';
import type { MechScope } from '@src/domain.objects/mech/MechScope';
import type { MechWatchCost } from '@src/domain.objects/mech/MechWatchCost';

import {
  genMechStatisticsTally,
  type MechStatisticsBy,
  type MechStatisticsOf,
} from './genMechStatisticsTally';
import { genMechSumsTally, type MechSumFilled } from './genMechSumsTally';
import { genMechWatchTally } from './genMechWatchTally';
import { getAllMechBoxLooks } from './getAllMechBoxLooks';
import type { MechKeeperFound } from './getAllMechKeepersOfRoles';
import type { MechReportSpan } from './getOneMechReportSpan';

/**
 * .what = who spent what over a span, who filled each sum, and what the watch itself spent
 */
export interface MechStatistics {
  ranked: MechStatisticsOf[];
  keptUp: { skill: string; time: { cpu: IsoDuration } }[];
  filled: MechSumFilled[];
  watch: MechWatchCost;
}

/**
 * .what = the ledger of a span, read once → each of those
 * .why = a ledger may be a GiB, so one report reads it one time
 */
export const getOneMechStatistics = async (input: {
  by: MechStatisticsBy;
  span: MechReportSpan;
  scope: MechScope;
  now: IsoTimeStamp;

  /** each one here, to mark it as one */
  keepers: MechKeeperFound[];

  /** how many cpus this box has */
  cores: number;
}): Promise<MechStatistics> => {
  const { by, span, scope, now, keepers, cores } = input;
  const statistics = genMechStatisticsTally({ by, keepers });
  const sums = genMechSumsTally({ scope });
  const watch = genMechWatchTally();
  await daoMechLedger.get.all(
    {
      since: span.since,
      until: span.until,
      scope,
      reach: 'own-or-sums',
    },
    (record) => {
      sums.add(record);
      if (!isMechRecordInScope({ record, scope })) return;
      statistics.add(record);
      watch.add(record);
    },
  );
  for (const one of getAllMechBoxLooks({ scope, now })) {
    statistics.addLook(one);
    sums.addBoxNow(one);
  }
  return {
    ...statistics.get(),
    filled: sums.filled(),
    watch: watch.get({ cores, span: span.span }),
  };
};
