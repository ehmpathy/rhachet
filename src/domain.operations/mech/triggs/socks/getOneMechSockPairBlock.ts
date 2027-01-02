import { daoMechRoomWanted } from '@src/access/daos/daoMechRoomWanted';
import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import type { MechSockPairRef } from '@src/domain.objects/mech/MechSockPairRef';
import { getAllMechInvocationsAlive } from '@src/domain.operations/mech/invocation/getAllMechInvocationsAlive';
import { getAllMechQuarantineOrdersInReach } from '@src/domain.operations/mech/quarantine/getAllMechQuarantineOrdersInReach';
import { getAllMechCarriersOfRole } from '@src/domain.operations/mech/triggs/getAllMechCarriersOfRole';
import {
  getAllMechTriggsSighted,
  type MechTriggSighted,
} from '@src/domain.operations/mech/triggs/getAllMechTriggsSighted';
import { asPathSegmentOfUri } from '@src/infra/filesystem/asPathSegmentOfUri';

/**
 * .what = may a pair run now? `free`, with what it would run; else what keeps it from that
 *
 * .note = `wait`: its events stay `kept`, with this as their cause. `gone`: no one is left to run them, or to
 *   have them
 */
export type MechSockPairBlock =
  | { word: 'free'; trigg: Extract<MechTriggSighted, { sight: 'seen' }> }
  | {
      word: 'wait';
      cause: 'last-invocation-alive' | 'unseen' | 'quarantined';
    }
  | { word: 'gone'; cause: 'no-recipient' | 'trigg-gone' };

/**
 * .what = what keeps a pair of a trigg and its recipient from its next invocation, the first that fits
 * .why = asked before each invocation, and as one ends. so a role that goes, a typo, and a clone that exits
 *   each bind at once (F278, F281, F292, F293, F313)
 *
 * .note = an invocation alive is asked first, or its events would read as given up on while it is at them
 * .note = where it waits for one invocation, a name is left at that one's width, and its end wakes the sock
 */
export const getOneMechSockPairBlock = async (
  input: { pair: MechSockPairRef },
  context: ContextMechSock,
): Promise<MechSockPairBlock> => {
  const { trigg8, clone } = input.pair;
  const { places } = context;
  const { triggs, view } = await getAllMechTriggsSighted(places, context.cli);

  // the one alive that is of this very pair, or of its skill and recipient by a trigg that is gone
  const getOneAlive = (ofSkill: string | null) =>
    getAllMechInvocationsAlive(places).find(
      (one) =>
        one.clone === clone &&
        (one.trigg8 === trigg8 ||
          (one.skill === ofSkill &&
            one.trigg.startsWith('sock://') &&
            !triggs.some(({ installed }) => installed.trigg8 === one.trigg8))),
    );

  /** wait for that one alone. it may have ended as its name was left, and then no one would wake us for it */
  const isWaitOwed = (ofSkill: string | null): boolean => {
    const alive = getOneAlive(ofSkill);
    if (!alive || places.runtime === null) return alive !== undefined;
    daoMechRoomWanted.set.findsert({
      runtime: places.runtime,
      width: asWidthOfSkill(alive),
      trigg8,
      invocation: alive.slug,
    });
    return getOneAlive(ofSkill)?.slug === alive.slug;
  };
  const asWait = (
    cause: Extract<MechSockPairBlock, { word: 'wait' }>['cause'],
  ) => ({ word: 'wait', cause }) as const;
  if (isWaitOwed(null)) return asWait('last-invocation-alive');

  // whom it is for, and by which trigg
  if (clone !== null && !view.clones.some(({ serial }) => serial === clone))
    return { word: 'gone', cause: 'no-recipient' };
  const found = triggs.find(({ installed }) => installed.trigg8 === trigg8);
  if (!found || (clone === null && found.installed.carrier === 'clone'))
    return { word: 'gone', cause: 'trigg-gone' };
  const carriers = getAllMechCarriersOfRole({
    role: found.installed.role,
    view,
  });
  const isCarried =
    clone === null
      ? carriers.tree === 'carries'
      : carriers.clones.includes(clone);
  if (found.sight !== 'seen' || !isCarried) return asWait('unseen');
  const { skill, trigg } = found.installed;
  if (isWaitOwed(skill)) return asWait('last-invocation-alive');
  const [order] = getAllMechQuarantineOrdersInReach(
    { skill, trigg, clone },
    { tree: places.tree.tree, runtime: places.runtime },
  );
  return order ? asWait('quarantined') : { word: 'free', trigg: found };
};

/** the skill's own width on one trigg, by the name that `width.rs` has for it */
const asWidthOfSkill = (input: { skill: string; trigg: string }): string =>
  `${input.skill.replace(/^skill:\/\//, '')}/trigg=${asPathSegmentOfUri({ uri: input.trigg })}`;
