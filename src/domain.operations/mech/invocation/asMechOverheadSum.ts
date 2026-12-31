import { toMilliseconds } from 'iso-time';

import type { MechOverhead } from '@src/domain.objects/mech/MechInvocationRecord';
import { asQuantCount } from '@src/infra/quant/asQuantCount';

/**
 * .what = the cost of two programs that worked on one record: their cpu together, and the larger one's ram
 * .why = a watch and a settler each work on a record, and it has room for one cost (F339)
 */
export const asMechOverheadSum = (input: {
  a: MechOverhead | null;
  b: MechOverhead;
}): MechOverhead => {
  const { a, b } = input;
  if (!a) return b;
  const ms = toMilliseconds(a.time.cpu) + toMilliseconds(b.time.cpu);
  const ram = Math.max(
    asQuantCount({ quant: a.iron.ram.size.max }),
    asQuantCount({ quant: b.iron.ram.size.max }),
  );
  return {
    time: { cpu: `PT${Math.round(ms * 10) / 10_000}S` as const },
    iron: { ram: { size: { max: `B ${ram}` } } },
  };
};
