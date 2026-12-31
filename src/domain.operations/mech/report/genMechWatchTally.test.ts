import { asIsoTimeStamp, type IsoDuration, toMilliseconds } from 'iso-time';

import { genSampleMechRecord } from '@src/.test/assets/genSampleMechRecord';
import type { MechOverhead } from '@src/domain.objects/mech/MechInvocationRecord';
import type { MechLedgerRecord } from '@src/domain.objects/mech/MechLedgerRecord';

import { genMechWatchTally } from './genMechWatchTally';

const asOverhead = (cpu: IsoDuration): MechOverhead => ({
  time: { cpu },
  iron: { ram: { size: { max: 'MiB 2' } } },
});
const getCost = (records: MechLedgerRecord[]) => {
  const tally = genMechWatchTally();
  for (const record of records) tally.add(record);
  return tally.get({ cores: 4, span: 'PT24H' });
};
const asCancelled = (at: string, cpu: IsoDuration) =>
  genSampleMechRecord({
    at,
    cpu,
    wall: 'PT10S',
    outcome: { watch: 'watched', how: 'cancelled', cause: 'time.cpu' },
    freed: {
      iron: { ram: { size: 'MiB 100' } },
      proc: { depth: 'TASK 5' },
    },
    overhead: asOverhead('PT0.1S'),
  });

describe('genMechWatchTally', () => {
  test('no record at all: naught, and no figure is made up', () => {
    expect(getCost([])).toMatchObject({
      spent: null,
      boxShare: 0,
      ended: null,
      refused: 0,
      payback: null,
      shares: { clean: { count: 0 }, settled: { count: 0 }, upkeep: {} },
    });
  });

  test('its cost is parted by whose record it is on, and the parts add up', () => {
    const cost = getCost([
      genSampleMechRecord({ at: '14:00', overhead: asOverhead('PT0.004S') }),
      genSampleMechRecord({
        at: '14:01',
        outcome: { watch: 'unwatched', how: 'ended', exit: 0, loss: null },
        overhead: asOverhead('PT0.02S'),
      }),
      asCancelled('14:02', 'PT10S'),
      {
        kind: 'upkeep',
        task: 'compile',
        occurredAt: asIsoTimeStamp('2026-12-29T14:03:00.000Z'),
        observedAt: asIsoTimeStamp('2026-12-29T14:03:00.000Z'),
        tree: '/a/tree',
        overhead: asOverhead('PT0.05S'),
      },
    ]);
    expect(cost.shares).toMatchObject({
      clean: { count: 1 },
      settled: { count: 2 },
      upkeep: { compile: { count: 1 } },
    });
    const parts = [
      cost.shares.clean,
      cost.shares.settled,
      ...Object.values(cost.shares.upkeep),
    ];
    const total = parts.reduce(
      (sum, one) => sum + toMilliseconds(one.time.cpu),
      0,
    );
    expect(total).toEqual(174);
    expect(toMilliseconds(cost.spent?.time.cpu ?? 'PT0S')).toEqual(174);
  });

  test('what it ended adds up, and says how soon that pays back', () => {
    const cost = getCost([
      asCancelled('14:00', 'PT10S'),
      asCancelled('14:01', 'PT5S'),
    ]);
    expect(cost.ended).toEqual({
      count: 2,
      iron: { cpu: { rate: 'CORE 1.5' }, ram: { size: 'MiB 200' } },
      proc: { depth: 'TASK 10' },
    });

    // 0.2 s of cpu, at 1.5 cores
    expect(toMilliseconds(cost.payback ?? 'PT0S')).toBeCloseTo(133, 0);
  });

  test('one that slept as it was ended pays naught back', () => {
    const cost = getCost([asCancelled('14:00', 'PT0S')]);
    expect(cost.ended?.count).toEqual(1);
    expect(cost.payback).toEqual(null);
  });

  test('a call that a quarantine refused is counted, and one for a full width is not', () => {
    const asRefused = (
      at: string,
      cause: 'quarantined' | 'skill-full',
    ): MechLedgerRecord =>
      genSampleMechRecord({
        at,
        outcome: { watch: 'watched', how: 'refused', cause },
      });
    const cost = getCost([
      asRefused('14:00', 'quarantined'),
      asRefused('14:01', 'quarantined'),
      asRefused('14:02', 'skill-full'),
    ]);
    expect(cost.refused).toEqual(2);
    expect(cost.shares.clean.count).toEqual(3);
  });
});
