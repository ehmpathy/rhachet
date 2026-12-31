import type { MechUnit } from '@src/domain.objects/mech/MechUnit';
import { asFnv64Hex } from '@src/infra/hash/asFnv64Hex';

/**
 * .what = a unit's name, less what follows its last dot: a cron's by its trigg, a sock's by its address
 * .why = whoever sends to a sock, installs it, or takes it away has to come to the same letters by themselves
 *
 * .note = a hash of an address, and never the address: a name in systemd may have few letters, and a path of
 *   a unix socket 107 bytes in all
 */
export const asMechUnitName = (input: {
  tree8: string;
  unit: Pick<MechUnit, 'kind' | 'trigg'> & { triggs: { trigg8: string }[] };
}): string => {
  const { tree8, unit } = input;
  const own =
    unit.kind === 'cron' ? unit.triggs[0]?.trigg8 : asMechSockHash(unit);
  return `rhachet-${tree8}-${own}`;
};

/**
 * .what = the eight letters that name a sock, wherever its address won't fit
 */
export const asMechSockHash = (input: { trigg: string }): string =>
  asFnv64Hex({ text: input.trigg }).slice(0, 8);
