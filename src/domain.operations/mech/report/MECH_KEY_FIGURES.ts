import type { MechBoxLook } from '@src/domain.objects/mech/MechBoxLook';
import type {
  MECH_BUDGET_KEYS,
  MechBudgetKey,
  MechFigureOf,
  MechSumKey,
} from '@src/domain.objects/mech/MechBudgetKey';
import type { MechInvocationReport } from '@src/domain.objects/mech/MechInvocationRecord';
import type { MechMaxOf } from '@src/domain.objects/mech/MechMaxOf';
import { asIsoQuantOfCount } from '@src/infra/quant/asIsoQuantOfCount';
import { asQuantCount } from '@src/infra/quant/asQuantCount';
import type { IsoQuant, IsoQuantFamily } from '@src/infra/quant/IsoQuant';

import { asBoxCpuRise } from './asBoxCpuRise';
import { asCoreOfCpuOverWall } from './asCoreOfCpuOverWall';
import { asMechNodeMax } from './asMechNodeMax';

/**
 * .what = where the figure is that a key's budget is judged by: of one invocation; for a key that binds a
 *   keeper's box, of that box; and for a key of a sum, of that sum as one invocation ended
 * .why = one per key of the key table, so a key that `cost` can't price won't compile (F310, F330)
 */
export const MECH_KEY_FIGURES: {
  [K in MechBudgetKey]: {
    ofInvocation: (report: MechInvocationReport) => MechFigureOf<K> | null;
    ofBox: (typeof MECH_BUDGET_KEYS)[K]['binds'] extends 'box'
      ? (looks: MechBoxLook[]) => MechMaxOf<K> | null
      : null;
    ofSum: K extends MechSumKey
      ? (
          around: MechInvocationReport['around'],
          whose: 'role' | 'repo',
        ) => MechFigureOf<K> | null
      : null;
  };
} = {
  'time.wall': {
    ofInvocation: (report) => report.used.time.wall,
    ofBox: null,
    ofSum: null,
  },
  'time.cpu': {
    ofInvocation: (report) => report.used.time.cpu,
    ofBox: null,
    ofSum: null,
  },
  'iron.cpu.rate': {
    ofInvocation: (report) => asCoreOfCpuOverWall(report.used.time),
    ofBox: (looks) => {
      const { cores } = asBoxCpuRise({ looks });
      if (cores === null) return null;
      return {
        seen: asIsoQuantOfCount({ count: cores, family: 'CORE' }),
        neverPast: null,
      };
    },
    ofSum: (around, whose) => around.sums?.[whose].iron.cpu.rate ?? null,
  },
  'iron.ram.size': {
    ofInvocation: (report) => report.used.iron.ram.size.max,
    ofBox: (looks) =>
      asMaxOfLevels({
        family: 'B',
        levels: looks.flatMap(({ box }) => [
          { node: box.node, level: box.iron.ram.size },
        ]),
      }),
    ofSum: (around, whose) => around.sums?.[whose].iron.ram.size.now ?? null,
  },
  'iron.disk.size': {
    ofInvocation: (report) => report.used.iron.disk?.size ?? null,
    ofBox: null,
    ofSum: (around, whose) => around.disk?.[whose].size ?? null,
  },
  'iron.disk.rate': {
    ofInvocation: (report) => report.used.iron.disk?.rate ?? null,
    ofBox: null,
    ofSum: (around, whose) => around.disk?.[whose].rate ?? null,
  },
  'proc.width': {
    ofInvocation: (report) => report.used.proc.width,
    ofBox: null,
    ofSum: (around, whose) => around.sums?.[whose].proc.width ?? null,
  },
  'proc.depth': {
    ofInvocation: (report) => report.used.proc.depth.max,
    ofBox: (looks) =>
      asMaxOfLevels({
        family: 'TASK',
        levels: looks.flatMap(({ box }) => [
          { node: box.node, level: box.proc.depth },
        ]),
      }),
    ofSum: null,
  },
};

/** the most a box had of what rises and falls, node by node */
const asMaxOfLevels = <TFamily extends IsoQuantFamily>(input: {
  family: TFamily;
  levels: {
    node: string;
    level: { now: IsoQuant | null; max: IsoQuant | null };
  }[];
}): {
  seen: IsoQuant<TFamily>;
  neverPast: IsoQuant<TFamily> | null;
} | null => {
  const { family } = input;
  const most = asMechNodeMax({
    looks: input.levels.flatMap(({ node, level }) => [
      {
        node,
        now: level.now === null ? null : asQuantCount({ quant: level.now }),
        max: level.max === null ? null : asQuantCount({ quant: level.max }),
      },
    ]),
  });
  if (!most) return null;
  return {
    seen: asIsoQuantOfCount({ count: most.seen, family }),
    neverPast:
      most.neverPast === null
        ? null
        : asIsoQuantOfCount({ count: most.neverPast, family }),
  };
};
