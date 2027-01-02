import type { IsoTimeStamp } from 'iso-time';

import { daoMechKeeperBox } from '@src/access/daos/daoMechKeeperBox';
import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechBudgetKey } from '@src/domain.objects/mech/MechBudgetKey';
import { MechKeeperBox } from '@src/domain.objects/mech/MechKeeperBox';
import { asMechName } from '@src/domain.operations/mech/address/asMechName';
import type { MechBoxCompiled } from '@src/domain.operations/mech/budget/asMechSlicesOfBudgetsText';
import { getAllMechQuarantineOrdersInReach } from '@src/domain.operations/mech/quarantine/getAllMechQuarantineOrdersInReach';
import type { MechSliceLimits } from '@src/domain.operations/mech/sum/asMechSliceText';
import { genMechSliceWithinLock } from '@src/domain.operations/mech/sum/genMechSliceWithinLock';
import { getOneCgroupUsage } from '@src/infra/cgroup/getOneCgroupUsage';
import { isCgroupPopulated } from '@src/infra/cgroup/isCgroupPopulated';
import { asQuantCount } from '@src/infra/quant/asQuantCount';
import { execSystemctlUser } from '@src/infra/systemd/execSystemctlUser';

import { join } from 'node:path';
import { asCloneOfReach } from './asCloneOfReach';
import type { ContextMechKeeper } from './genContextMechKeeper';
import { getOneMechKeeperBoxCounts } from './getOneMechKeeperBoxCounts';
import { setMechKeeperBoxOpenWithinLock } from './setMechKeeperBoxOpenWithinLock';
import { setMechKeeperBoxSettledWithinLock } from './setMechKeeperBoxSettledWithinLock';
import { withMechKeeperBox } from './withMechKeeperBox';

/**
 * .what = a keeper's box, as one invocation of it finds it
 */
export type MechKeeperBoxMade =
  /** up, and open to it */
  | { kind: 'open'; box: MechBoxCompiled; unkept: MechBudgetKey[] }
  /** its trigg was quarantined meanwhile, maybe by what was read here. its box is shut */
  | { kind: 'quarantined' };

/**
 * .what = the box of a keeper, up and with its limits, for an invocation that is about to start in it; null where
 *   the skill is no keeper
 * .why = what broke in it since the last read is struck for first, on whoever filled it then. only after that
 *   does this invocation's trigg go on its line, and only where it is this one that fills it (F170, F179)
 *
 * .note = one that systemd won't make throws. its caller runs the invocation in a plain node then (F205)
 */
export const genMechKeeperBox = (
  input: {
    skill: string;
    trigg: string;
    clone: string | null;
    now: IsoTimeStamp;
  },
  context: ContextMechKeeper,
): Promise<MechKeeperBoxMade | null> =>
  withMechKeeperBox(input, context, async (box): Promise<MechKeeperBoxMade> => {
    const { skill, trigg, clone, now } = input;
    const { tree, dir } = context.tree;
    const settled = await setMechKeeperBoxSettledWithinLock(
      { box, asked: 'look', now },
      context,
    );
    const orders = getAllMechQuarantineOrdersInReach(
      { skill, trigg, clone: asCloneOfReach(input) },
      { tree, runtime: dir },
    );
    if (orders.length > 0) return { kind: 'quarantined' };

    // whoever fills it is on its line before it can be filled: an engine may, the moment that it is open. so this
    // asks of the box's own node alone, unlike `isMechKeeperUp`: a skill called from in there fills no box
    const at = join(context.root, box.node);
    const isEmpty = !isCgroupPopulated({ node: at });
    const setLine = (): void => {
      const counts = getOneMechKeeperBoxCounts({ box }, context);
      daoMechKeeperBox.set({
        tree,
        box: new MechKeeperBox({
          skill,

          // not there yet: then it is no node, so the one it will be is read from zero, all of it this fill's own
          boot: counts?.boot ?? '-',
          node: counts?.node ?? 0,
          since: now,
          trigg,
          clone,
          readAt: now,
          killed: counts?.ram?.killed ?? 0,

          // whoever was in it as it broke asks for that time later
          breachAt: daoMechKeeperBox.get({ tree, skill })?.breachAt ?? null,
          met: counts?.ram?.met ?? { own: 0, role: 0, repo: 0, below: 0 },
          cpuBefore: getOneCgroupUsage({ node: at })?.cpu ?? null,
        }),
      });
    };
    if (isEmpty) setLine();
    await setMechKeeperBoxOpenWithinLock(box, context);

    // the limits as they are to be, less a depth that would read as a breach that never was
    const wanted: MechSliceLimits = {
      'iron.ram.size': box.limits['iron.ram.size']?.value,
      'iron.cpu.rate': box.limits['iron.cpu.rate']?.value,
      'proc.depth': box.limits['proc.depth']?.value,
    };
    const depth = await getOneDepthThatFits({ box, wanted, isEmpty }, context);
    const made = await genMechSliceWithinLock(
      {
        tree,
        slice: box.slice,
        words: `rhachet: what ${asMechName({ address: skill })} keeps up`,
        limits: { ...wanted, 'proc.depth': depth.value },
      },
      context,
    );
    if (isEmpty) setLine();
    return {
      kind: 'open',
      box,
      unkept: [
        ...new Set([
          ...settled.unkept,
          ...made.unkept,
          ...(depth.fits === 'later' ? (['proc.depth'] as const) : []),
        ]),
      ],
    };
  });

/**
 * .what = the depth that the box is given now: as asked, or the one it has, where it had more tasks than asked
 *   already
 * .why = the kernel's figure of the most it ever had never falls. a limit below that would strike a sound server,
 *   for what it did under the older one. so an empty box is made anew, and any other keeps its limit till then
 */
const getOneDepthThatFits = async (
  input: {
    box: MechBoxCompiled;
    wanted: MechSliceLimits;
    isEmpty: boolean;
  },
  context: ContextMechKeeper,
): Promise<{ value: MechSliceLimits['proc.depth']; fits: 'now' | 'later' }> => {
  const { box, isEmpty } = input;
  const value = input.wanted['proc.depth'];
  const { peak, most } = getOneMechKeeperBoxCounts({ box }, context)?.tasks ?? {
    peak: null,
    most: null,
  };
  if (!value || peak === null || peak <= asQuantCount({ quant: value }))
    return { value, fits: 'now' };
  if (!isEmpty)
    return {
      value: most === null ? undefined : `TASK ${most - 1}`,
      fits: 'later',
    };
  await execSystemctlUser({
    args: ['stop', box.slice],
    path: context.path,
    wait: MECH_BUILTIN_LIMITS.box.unitWait,
  });
  return { value, fits: 'now' };
};
