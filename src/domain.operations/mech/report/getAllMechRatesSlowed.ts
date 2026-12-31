import type { IsoDuration } from 'iso-time';

import type { MechRateKey } from '@src/domain.objects/mech/MechBudgetKey';

const RATE_KEYS: MechRateKey[] = ['iron.cpu.rate', 'iron.disk.rate'];

/**
 * .what = each rate that slowed an invocation, with how long
 */
export const getAllMechRatesSlowed = (input: {
  by: Partial<Record<MechRateKey, IsoDuration>>;
}): [MechRateKey, IsoDuration][] =>
  RATE_KEYS.flatMap((key): [MechRateKey, IsoDuration][] => {
    const span = input.by[key];
    return span === undefined ? [] : [[key, span]];
  });
