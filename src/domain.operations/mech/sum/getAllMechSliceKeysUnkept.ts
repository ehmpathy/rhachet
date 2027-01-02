import type { MechBudgetKey } from '@src/domain.objects/mech/MechBudgetKey';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { asQuantCount } from '@src/infra/quant/asQuantCount';
import type { IsoQuant } from '@src/infra/quant/IsoQuant';

import { join } from 'node:path';
import type { MechSliceLimits } from './asMechSliceText';

/** the kernel keeps ram by whole pages */
const PAGE = 4096;

/** how far a rate may be off, in cores: systemd reads two decimals of a percent */
const RATE_SLACK = 0.0001;

/**
 * .what = the limits a slice is to have → each that the kernel has not
 * .why = systemd says yes to a limit that it then can't keep, so the kernel alone is asked whether it binds
 *
 * .note = a limit that was lifted, and binds yet, is unkept too
 */
export const getAllMechSliceKeysUnkept = (input: {
  node: string;
  limits: MechSliceLimits;
}): MechBudgetKey[] => {
  const { limits } = input;
  const textOf = (file: string): string | null =>
    getFileContentOrNull({ path: join(input.node, file) })?.trim() ?? null;
  const isFree = (text: string | null): boolean =>
    text === null || text === 'max' || text.startsWith('max ');

  const countOf = (quant: IsoQuant | undefined): number | null =>
    quant === undefined ? null : asQuantCount({ quant });
  const [ram, rate, depth] = [
    countOf(limits['iron.ram.size']),
    countOf(limits['iron.cpu.rate']),
    countOf(limits['proc.depth']),
  ];
  const [ramMax, rateMax, depthMax] = [
    textOf('memory.max'),
    textOf('cpu.max'),
    textOf('pids.max'),
  ];
  const [quota, period] = (rateMax ?? '').split(' ');
  const kept: Record<keyof MechSliceLimits, boolean> = {
    'iron.ram.size':
      ram === null
        ? isFree(ramMax)
        : ramMax === String(Math.floor(ram / PAGE) * PAGE) &&
          textOf('memory.swap.max') === '0',
    'iron.cpu.rate':
      rate === null
        ? isFree(rateMax)
        : Math.abs(Number(quota) / Number(period) - rate) <= RATE_SLACK,
    'proc.depth':
      depth === null ? isFree(depthMax) : depthMax === String(depth + 1),
  };
  return (['iron.ram.size', 'iron.cpu.rate', 'proc.depth'] as const).filter(
    (key) => !kept[key],
  );
};
