import { type IsoDuration, toMilliseconds } from 'iso-time';

import type { MechFreed } from '@src/domain.objects/mech/MechInvocationRecord';
import type { MechLedgerRecord } from '@src/domain.objects/mech/MechLedgerRecord';
import type { MechUpkeepRecord } from '@src/domain.objects/mech/MechUpkeepRecord';
import type {
  MechWatchCost,
  MechWatchShare,
} from '@src/domain.objects/mech/MechWatchCost';
import { asIsoQuantOfCount } from '@src/infra/quant/asIsoQuantOfCount';
import { asQuantCount } from '@src/infra/quant/asQuantCount';
import { asIsoDurationAdded } from '@src/infra/time/asIsoDurationAdded';
import { asIsoDurationOfMs } from '@src/infra/time/asIsoDurationOfMs';

import { asCoreOfCpuOverWall } from './asCoreOfCpuOverWall';

/** a share as it is added up */
interface Share {
  count: number;
  cpu: IsoDuration;
}

/**
 * .what = the records of a span, one at a time → what the watch itself spent, and what it stopped
 * .why = whether the watch pays for itself is read, never taken on trust (F339)
 *
 * .note = each figure is measured, but `payback`, which says what would have been. no figure of cpu saved:
 *   no one can measure what never ran
 */
export const genMechWatchTally = (): {
  add: (record: MechLedgerRecord) => void;
  get: (of: { cores: number; span: IsoDuration }) => MechWatchCost;
} => {
  // .note = deliberate mutation: this tally is its own maker's alone
  const clean: Share = { count: 0, cpu: 'PT0S' };
  const settled: Share = { count: 0, cpu: 'PT0S' };
  const upkeep: Partial<Record<MechUpkeepRecord['task'], Share>> = {};
  const ended = { count: 0, cores: 0, ram: 0, depth: 0 };
  const spent: Share & { ram: number } = { count: 0, cpu: 'PT0S', ram: 0 };
  const calls = { refused: 0 };
  const setEnded = (freed: MechFreed, cores: number): void => {
    const { ram } = freed.iron;
    const { depth } = freed.proc;
    ended.count++;
    ended.cores += cores;
    if (ram.size !== null) ended.ram += asQuantCount({ quant: ram.size });
    if (depth !== null) ended.depth += asQuantCount({ quant: depth });
  };

  // whose cost a record's is: rhachet's own task, a settler's, or the gate's alone
  const getShareOf = (record: MechLedgerRecord): Share => {
    if (record.kind === 'upkeep') {
      const share = upkeep[record.task] ?? { count: 0, cpu: 'PT0S' };
      upkeep[record.task] = share;
      return share;
    }
    if (record.kind !== 'invocation' || record.strike) return settled;
    const { watch, how } = record.outcome;
    return watch === 'watched' && (how === 'ended' || how === 'refused')
      ? clean
      : settled;
  };
  return {
    add: (record) => {
      if (record.kind === 'invocation') {
        const { outcome, report } = record;
        if (outcome.how === 'refused' && outcome.cause === 'quarantined')
          calls.refused++;
        if (report?.cleanup.freed && outcome.how !== 'ended') {
          const rate = asCoreOfCpuOverWall(report.used.time);
          setEnded(
            report.cleanup.freed,
            rate === null ? 0 : asQuantCount({ quant: rate }),
          );
        }
      }
      if (record.kind === 'keeper-stop' && record.freed)
        setEnded(record.freed, 0);
      if (!('overhead' in record) || !record.overhead) return;

      const { time, iron } = record.overhead;
      spent.count++;
      spent.cpu = asIsoDurationAdded({ of: spent.cpu, and: time.cpu });
      spent.ram = Math.max(
        spent.ram,
        asQuantCount({ quant: iron.ram.size.max }),
      );
      const share = getShareOf(record);
      share.count++;
      share.cpu = asIsoDurationAdded({ of: share.cpu, and: time.cpu });
    },
    get: ({ cores, span }) => ({
      spent:
        spent.count === 0
          ? null
          : {
              time: { cpu: spent.cpu },
              iron: {
                ram: {
                  size: {
                    max: asIsoQuantOfCount({ count: spent.ram, family: 'B' }),
                  },
                },
              },
            },
      boxShare:
        toMilliseconds(spent.cpu) / Math.max(1, cores * toMilliseconds(span)),
      shares: {
        clean: asShare(clean),
        settled: asShare(settled),
        upkeep: Object.fromEntries(
          Object.entries(upkeep).flatMap(([task, one]) => [
            [task, asShare(one)],
          ]),
        ),
      },
      ended:
        ended.count === 0
          ? null
          : {
              count: ended.count,
              iron: {
                cpu: {
                  rate: asIsoQuantOfCount({
                    count: ended.cores,
                    family: 'CORE',
                  }),
                },
                ram: {
                  size: asIsoQuantOfCount({ count: ended.ram, family: 'B' }),
                },
              },
              proc: {
                depth: asIsoQuantOfCount({
                  count: ended.depth,
                  family: 'TASK',
                }),
              },
            },
      refused: calls.refused,
      payback:
        ended.cores > 0
          ? asIsoDurationOfMs({ ms: toMilliseconds(spent.cpu) / ended.cores })
          : null,
    }),
  };
};

const asShare = (one: Share): MechWatchShare => ({
  count: one.count,
  time: { cpu: one.cpu },
});
