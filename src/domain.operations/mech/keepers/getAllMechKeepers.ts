import {
  type IsoTimeStamp,
  toMilliseconds,
  toMillisecondsSinceEpoch,
} from 'iso-time';

import { daoMechKeeperBox } from '@src/access/daos/daoMechKeeperBox';
import type { MechKeeperBox } from '@src/domain.objects/mech/MechKeeperBox';
import type { MechBoxCompiled } from '@src/domain.operations/mech/budget/asMechSlicesOfBudgetsText';
import { getAllMechSlicesCompiled } from '@src/domain.operations/mech/budget/getAllMechSlicesCompiled';
import { getAllMechQuarantineOrdersInReach } from '@src/domain.operations/mech/quarantine/getAllMechQuarantineOrdersInReach';
import type { MechKeeperFound } from '@src/domain.operations/mech/report/getAllMechKeepersOfRoles';
import { getOneMechBoxUse } from '@src/domain.operations/mech/report/getOneMechBoxUse';
import { asIsoQuantOfCount } from '@src/infra/quant/asIsoQuantOfCount';
import type { IsoQuant } from '@src/infra/quant/IsoQuant';
import { isSystemdUnitMasked } from '@src/infra/systemd/isSystemdUnitMasked';

import { join } from 'node:path';
import { asCloneOfReach } from './asCloneOfReach';
import type { ContextMechKeeper } from './genContextMechKeeper';
import { isMechKeeperUp } from './isMechKeeperUp';

/**
 * .what = one key of a keeper's box: what is in use, beside its limit
 */
export interface MechKeeperUse {
  key: keyof MechBoxCompiled['limits'];

  /** null where this kernel has no such figure, or it was up too briefly for a rate */
  used: IsoQuant | null;

  /** null where no budget limits it */
  limit: IsoQuant | null;
}

/**
 * .what = a keeper of this worktree, and how its box is now
 */
export interface MechKeeperSeen extends MechKeeperFound {
  box: /** no box was ever made for it, or it is there with no process in it */
    | { kind: 'empty' }
    /** `filled` is null where its line can't be read */
    | {
        kind: 'up';
        slice: string;
        filled: Pick<MechKeeperBox, 'since' | 'trigg' | 'clone'> | null;
        uses: MechKeeperUse[];
      }
    /** masked, so that no one starts a process in it. by a quarantine, that is there yet, or by a `del` */
    | { kind: 'shut'; slice: string; by: 'quarantine' | 'del' };
}

/** a rate over less than this is a rate of its start alone */
const SPAN_LEAST_MS = toMilliseconds('PT1M');

/**
 * .what = each keeper asked for, with what it keeps up and what that uses against its limits
 * .why = `keepers get`, a boot, and a stop tell the same of it
 *
 * .note = it only looks: no lock, no call to systemd, and naught is struck for
 * .note = the rate is its mean since the box was filled, never the one of this moment
 */
export const getAllMechKeepers = (
  input: { keepers: MechKeeperFound[]; now: IsoTimeStamp },
  context: ContextMechKeeper,
): MechKeeperSeen[] => {
  const { boxes } = getAllMechSlicesCompiled({ gitroot: context.tree.tree });
  return Array.from(input.keepers, (keeper) => {
    const box = boxes.find((one) => one.skill === keeper.skill);
    return {
      ...keeper,
      box: box
        ? asBoxSeen({ box, now: input.now }, context)
        : { kind: 'empty' as const },
    };
  });
};

const asBoxSeen = (
  input: { box: MechBoxCompiled; now: IsoTimeStamp },
  context: ContextMechKeeper,
): MechKeeperSeen['box'] => {
  const { box, now } = input;
  const { skill, slice, node, limits } = box;
  const { tree, dir } = context.tree;
  const line = daoMechKeeperBox.get({ tree, skill });
  const isUp = isMechKeeperUp(box, context);
  if (!isUp && isSystemdUnitMasked({ unit: slice })) {
    const orders = line
      ? getAllMechQuarantineOrdersInReach(
          { skill, trigg: line.trigg, clone: asCloneOfReach(line) },
          { tree, runtime: dir },
        )
      : [];
    return {
      kind: 'shut',
      slice,
      by: orders.length > 0 ? 'quarantine' : 'del',
    };
  }
  if (!isUp) return { kind: 'empty' };

  const use = getOneMechBoxUse({ node: join(context.root, node) });
  return {
    kind: 'up',
    slice,
    filled: line && {
      since: line.since,
      trigg: line.trigg,
      clone: line.clone,
    },
    uses: asUsesOfBox({ use, line, limits, now }),
  };
};

/** what a box uses, each beside its limit. its cpu is a rate, over the span since this fill of it */
const asUsesOfBox = (input: {
  use: ReturnType<typeof getOneMechBoxUse>;
  line: ReturnType<typeof daoMechKeeperBox.get>;
  limits: MechBoxCompiled['limits'];
  now: IsoTimeStamp;
}): Extract<MechKeeperSeen['box'], { kind: 'up' }>['uses'] => {
  const { use, line, limits, now } = input;
  const spanMs = line
    ? toMillisecondsSinceEpoch(now) - toMillisecondsSinceEpoch(line.since)
    : 0;
  const cpu = use?.time.cpu ?? null;

  // a node counts on from one fill to the next, so what it had used before this one is no part of the rate
  const isSame =
    line !== null && use?.node === `${line.boot.slice(0, 8)}.${line.node}`;
  const cpuBeforeMs =
    isSame && line.cpuBefore ? toMilliseconds(line.cpuBefore) : 0;
  return [
    {
      key: 'iron.cpu.rate',
      used:
        cpu !== null && spanMs >= SPAN_LEAST_MS
          ? asIsoQuantOfCount({
              count: Math.max(0, toMilliseconds(cpu) - cpuBeforeMs) / spanMs,
              family: 'CORE',
            })
          : null,
      limit: limits['iron.cpu.rate']?.value ?? null,
    },
    {
      key: 'iron.ram.size',
      used: use?.iron.ram.size.now ?? null,
      limit: limits['iron.ram.size']?.value ?? null,
    },
    {
      key: 'proc.depth',
      used: use?.proc.depth.now ?? null,
      limit: limits['proc.depth']?.value ?? null,
    },
  ];
};
