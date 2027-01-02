import { toMillisecondsSinceEpoch } from 'iso-time';

import { daoMechQuarantineOrder } from '@src/access/daos/daoMechQuarantineOrder';
import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechNoticeFact } from '@src/domain.objects/mech/MechNoticeFact';
import type { MechQuarantineReach } from '@src/domain.objects/mech/MechQuarantineOrder';
import { asCloneAddressHuman } from '@src/domain.operations/clone/asCloneAddressHuman';
import { asMechQuarantineReadout } from '@src/domain.operations/mech/quarantine/asMechQuarantineReadout';
import { asMechQuarantineReasonNodes } from '@src/domain.operations/mech/quarantine/asMechQuarantineReasonNodes';
import { asMechQuarantineRefuser } from '@src/domain.operations/mech/quarantine/asMechQuarantineRefuser';
import type {
  MechQuarantineNamed,
  MechQuarantineSeen,
} from '@src/domain.operations/mech/quarantine/getAllMechQuarantinesSeen';
import { asMechFixAboutOfStrike } from '@src/domain.operations/mech/text/asMechFixAboutOfStrike';
import { asMechFixLines } from '@src/domain.operations/mech/text/asMechFixLines';
import type { TreeNode } from '@src/utils/asTreeNodeLines';

import { asMechNoticeWhoseOfSkill } from './asMechNoticeWhoseOfSkill';
import type { MechNoticeLook } from './genMechNoticeLook';

/**
 * .what = how a quarantine reads: as a chore to do, or as a choice that someone made; or as one that a disk
 *   would not take, whoever set it
 */
type Sort = 'strikes' | 'hand' | 'unwritten';

/**
 * .what = the quarantines of one sort that reach here, each with why, its cost to cut, and how to lift it
 * .why = a skill that a brain may reach for will refuse, and it is told before it does
 *
 * .note = one that can't be read binds all the same, and is told as a chore
 * .note = one on a cron or a sock that no trigg here has any more refuses naught, so no one is told (F286)
 */
export const getAllMechNoticesOfQuarantine = (
  input: { sort: Sort },
  look: MechNoticeLook,
): MechNoticeFact[] =>
  look.quarantines.flatMap((seen): MechNoticeFact[] => {
    if (asSort(seen) !== input.sort) return [];
    if (seen.kind === 'unnamed')
      return [
        {
          about: seen.marker,
          lastAsk: null,
          to: 'brain',
          stand: 'tell',
          files: [],
          whose: { kind: 'everyone' },
          said: {
            kind: 'node',
            node: asMechQuarantineReadout({ seen, now: look.now }),
          },
        },
      ];
    if (!isInUse({ reach: seen.reach }, look)) return [];
    const { reach, order, snooze } = seen;
    const isQuiet = snooze !== null && look.moment !== 'boot';
    return [
      {
        // its marker's own date, so one that was lifted and set again is another
        about: [
          reach.skill ?? '*',
          reach.trigg ?? '*',
          reach.tree === null ? 'grove' : 'tree',
          reach.clone ?? '*',
          order?.set.occurredAt ?? 'unread',
          ...(input.sort === 'strikes' ? asSnoozeEnds({ seen }, look) : []),
        ].join(' '),
        lastAsk: null,
        to: 'brain',
        files: [],
        whose:
          input.sort === 'unwritten'
            ? { kind: 'everyone' }
            : reach.clone === null
              ? asMechNoticeWhoseOfSkill({
                  skill: reach.skill,
                  ifNone: 'no-one',
                })
              : { kind: 'clone', clone: reach.clone },
        stand: isQuiet && input.sort === 'strikes' ? 'quiet' : 'tell',
        said: { kind: 'node', node: asNode({ seen, sort: input.sort }, look) },
      },
    ];
  });

const asSort = (seen: MechQuarantineSeen): Sort => {
  if (seen.kind === 'unnamed') return 'strikes';
  if (seen.place === 'unwritten') return 'unwritten';
  return seen.order && 'reason' in seen.order.grounds ? 'hand' : 'strikes';
};

/** a cron or a sock is declared under `triggs` alone, so each one there is, is known; of a hook or a call none is asked */
const isInUse = (
  input: { reach: MechQuarantineReach },
  look: MechNoticeLook,
): boolean => {
  const { skill, trigg } = input.reach;
  if (trigg === null || !/^(cron|sock):\/\//.test(trigg)) return true;
  return look.view.declared.some(
    (one) => one.trigg === trigg && (skill === null || one.skill === skill),
  );
};

/** the end of its last snooze here, once that is over: so the next stop tells it, in that same turn too (F300) */
const asSnoozeEnds = (
  input: { seen: MechQuarantineNamed },
  look: MechNoticeLook,
): string[] => {
  const { reach } = input.seen;
  const last = daoMechQuarantineOrder.snooze.get({
    tree: look.places.tree.tree,
    of: reach.tree === null ? 'grove' : 'tree',
    reach,
  });
  if (!last) return [];
  const isOver =
    toMillisecondsSinceEpoch(last.range.until) <=
    toMillisecondsSinceEpoch(look.now);
  return isOver ? [last.range.until] : [];
};

const asNode = (
  input: { seen: MechQuarantineNamed; sort: Sort },
  look: MechNoticeLook,
): TreeNode => {
  const { seen, sort } = input;
  const { reach, order, home } = seen;
  const readout = asMechQuarantineReadout({ seen, now: look.now });
  if (typeof readout === 'string' || !('below' in readout)) return readout;
  const [whom = '', ...rest] = readout.below;
  const [delWith, ...others] = rest.reverse();
  const about = others.reverse();
  const refusedBy = `refused by = ${asMechQuarantineRefuser({ trigg: reach.trigg })}`;

  // one that someone chose: who and why first, and no word to undo it while that is so
  const isByHand = order !== null && 'reason' in order.grounds;
  const reasons = asMechQuarantineReasonNodes({ seen });
  if (isByHand)
    return {
      text: readout.text,
      below: [
        ...reasons,
        whom,
        refusedBy,
        ...about.filter((node) => !reasons.includes(node)),
        ...(typeof delWith === 'object' && 'below' in delWith
          ? [
              {
                text: 'lift it only once that is no longer so, with',
                below: delWith.below,
              },
            ]
          : []),
      ],
    };

  // one that strikes set: the cost to cut, by the last of them
  const strikes =
    order && 'strikes' in order.grounds ? order.grounds.strikes : [];
  const strike = strikes.at(-1);
  const cure =
    strike && reach.skill !== null && home
      ? asMechFixLines({
          skill: reach.skill,
          trigg: reach.trigg ?? 'call',
          about: asMechFixAboutOfStrike({ strike }),
          home,
          reach,
        })
      : delWith
        ? [delWith]
        : [];
  const isSnoozable = sort === 'strikes' && look.moment !== 'boot';
  return {
    text: readout.text,
    below: [
      whom,
      refusedBy,
      ...about,
      ...cure,
      ...(isSnoozable
        ? [
            {
              text: 'someone is on it? quiet this for a while',
              below: [asSnoozeCall({ reach })],
            },
          ]
        : []),
    ],
  };
};

const asSnoozeCall = (input: { reach: MechQuarantineReach }): string => {
  const { skill, trigg, clone } = input.reach;
  return [
    'rhx roles mech quarantine snooze',
    ...(skill === null ? [] : [`--skill ${skill}`]),
    ...(trigg === null ? [] : [`--trigg ${trigg}`]),
    ...(clone === null
      ? []
      : [`--clone ${asCloneAddressHuman({ slug: null, serial: clone })}`]),
    `--for ${MECH_BUILTIN_LIMITS.quarantine.snoozeSpan}`,
    "--reason '<who is on it>'",
  ].join(' ');
};
