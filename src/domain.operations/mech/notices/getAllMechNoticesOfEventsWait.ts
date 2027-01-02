import {
  addDuration,
  type IsoTimeStamp,
  toMilliseconds,
  toMillisecondsSinceEpoch,
} from 'iso-time';

import { asMechSockPairKey } from '@src/domain.objects/mech/asMechSockPairKey';
import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import { MECH_BUDGET_KEYS_LISTED } from '@src/domain.objects/mech/MechBudgetKey';
import type { MechNoticeFact } from '@src/domain.objects/mech/MechNoticeFact';
import type { MechSockTriggCause } from '@src/domain.objects/mech/MechSockEventRecord';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import { asMechLockPath } from '@src/domain.operations/mech/tree/asMechLockPath';
import { asMechTriggsPaired } from '@src/domain.operations/mech/triggs/asMechTriggsPaired';
import { asMechSockCauseText } from '@src/domain.operations/mech/triggs/socks/asMechSockCauseText';
import { getOneMechSockCloneOfSerial } from '@src/domain.operations/mech/triggs/socks/getOneMechSockCloneOfSerial';
import { isMechSockCauseRoom } from '@src/domain.operations/mech/triggs/socks/isMechSockCauseRoom';
import {
  getOneMechTriggSight,
  type MechTriggSight,
} from '@src/domain.operations/mech/triggs/units/getOneMechTriggSight';
import { isFileLocked } from '@src/infra/lock/isFileLocked';
import { asCountText } from '@src/utils/asCountText';

import { asMechSockPairAbout } from './asMechSockPairAbout';
import { asMechSockPairText } from './asMechSockPairText';
import { asMechSockPrintedNodes } from './asMechSockPrintedNodes';
import type {
  MechInvocationAliveSeen,
  MechNoticeLook,
} from './genMechNoticeLook';
import {
  getAllMechSockPairsOpen,
  type MechSockPairOpen,
} from './getAllMechSockPairsOpen';

const WAIT_TOLD_MS = toMilliseconds(MECH_BUILTIN_LIMITS.socks.sockWaitTold);
const INIT = 'solve = run rhx init, which has each sock try what it owes';

/**
 * .what = the events that no wake has served for `sockWaitTold`, one fact per sock, skill, and recipient; each
 *   with what it waits for, by its cause
 * .why = an event that was kept is owed, and on a quiet stream no one else would ask after it
 *
 * .note = `quiet` while a wake is at them, or a quarantine is why: that kind tells it. the fact lasts all the
 *   same, or a try that gives none back would refuse one more stop (F226, F264)
 */
export const getAllMechNoticesOfEventsWait = (
  look: MechNoticeLook,
): MechNoticeFact[] => {
  const nowMs = toMillisecondsSinceEpoch(look.now);
  return getAllMechSockPairsOpen(look).flatMap((pair): MechNoticeFact[] => {
    const late = pair.events.filter(
      ({ event, at }) =>
        at.status === 'kept' &&
        nowMs - toMillisecondsSinceEpoch(event.observedAt) > WAIT_TOLD_MS,
    );
    const [first] = late;
    const last = late.at(-1);
    if (!first || !last) return [];
    const { clone } = pair.recipient;
    const isCloneHere =
      clone !== null && look.view.clones.some(({ serial }) => serial === clone);
    return [
      {
        about: asMechSockPairAbout({ pair }),
        lastAsk: null,
        to: 'brain',
        files: [],
        whose: isCloneHere ? { kind: 'clone', clone } : { kind: 'everyone' },
        stand:
          isPairAtWork({ pair }, look) || isPairQuarantined({ pair }, look)
            ? 'quiet'
            : 'tell',
        said: {
          kind: 'node',
          node: {
            text: `${asMechSockPairText({
              pair,
              clone:
                clone === null
                  ? null
                  : getOneMechSockCloneOfSerial({
                      repoPath: look.cli.gitroot,
                      serial: clone,
                    }),
            })} · ${asCountText({ count: late.length, of: 'event' })} not served`,
            below: [
              `the oldest came at ${first.event.observedAt}`,
              `the last one's reason = ${last.at.cause ? asMechSockCauseText({ cause: last.at.cause }) : 'no wake has had it'}`,
              ...asMechSockPrintedNodes({ at: last.at }),
              ...asCure({ pair, cause: last.at.cause }, look),
            ],
          },
        },
      },
    ];
  });
};

/** whoever runs a pair's events has its lock till it is done (F226) */
const isPairAtWork = (
  input: { pair: MechSockPairOpen },
  look: MechNoticeLook,
): boolean => {
  const { trigg8, recipient } = input.pair;
  const { runtime } = look.places;
  if (runtime === null) return false;
  const name = asMechSockPairKey({ trigg8, clone: recipient.clone });
  return isFileLocked({
    path: asMechLockPath({ dir: runtime, of: { kind: 'sock-pair', name } }),
  });
};

const isPairQuarantined = (
  input: { pair: MechSockPairOpen },
  look: MechNoticeLook,
): boolean => {
  const { installed, recipient } = input.pair;
  return look.quarantines.some((seen) => {
    if (seen.kind === 'unnamed') return false;
    const { skill, trigg, clone } = seen.reach;
    return (
      (skill === null || skill === installed?.skill) &&
      (trigg === null || trigg === recipient.trigg) &&
      (clone === null || clone === recipient.clone)
    );
  });
};

const asCure = (
  input: { pair: MechSockPairOpen; cause: MechSockTriggCause | null },
  look: MechNoticeLook,
): string[] => {
  const { pair, cause } = input;
  if (isMechSockCauseRoom({ cause })) return asCureOfRoom(input, look);
  if (cause === 'last-invocation-alive') return asCureOfAlive({ pair }, look);
  if (cause === 'unseen') return asCureOfUnseen({ pair }, look);
  return isBadTry(cause)
    ? ['solve = cure what it printed first, and only then run rhx init']
    : [INIT];
};

/** a try that ended badly by itself would end so again. any other end was not its own */
const isBadTry = (cause: MechSockTriggCause | null): boolean =>
  cause !== null &&
  (/^exit \d+$/.test(cause) ||
    ['timedout', 'box-kill', 'keeper-in-fence'].includes(cause) ||
    MECH_BUDGET_KEYS_LISTED.some((key) => key === cause));

/** which width is full, and by whom (F301) */
const asCureOfRoom = (
  input: { pair: MechSockPairOpen; cause: MechSockTriggCause | null },
  look: MechNoticeLook,
): string[] => {
  const { pair, cause } = input;
  const skill = pair.installed?.skill ?? null;
  const own = skill === null ? null : asMechOfAddress({ address: skill });
  const isOfWidth = (one: MechInvocationAliveSeen): boolean => {
    if (cause === 'repo-full') return true;
    if (cause === 'skill-full')
      return one.skill === skill && one.trigg === pair.recipient.trigg;
    const mech = asMechOfAddress({ address: one.skill });
    return !!mech && mech.repo === own?.repo && mech.role === own?.role;
  };
  const alive = look.alive
    .filter(isOfWidth)
    .sort((a, b) => toMilliseconds(a.born) - toMilliseconds(b.born));
  const whose = {
    'skill-full': 'its own width, `proc.width` of the skill or its trigg,',
    'role-full': "its role's width, `budget.sum` of its mech.yml,",
    'repo-full': "this repo's width, `budget.sum` of .agent/budget.mech.yml,",
  };
  const of =
    cause === 'role-full' || cause === 'repo-full' ? cause : 'skill-full';
  const [oldest] = alive;
  return [
    ...(oldest
      ? [
          `${whose[of]} is full, by ${asCountText({ count: alive.length, of: 'invocation' })}, the oldest ${asSinceText(oldest.since)}`,
          'it is asked again as one of these ends',
        ]
      : [`${whose[of]} was full, and no invocation is in it now`, INIT]),
    'more room = raise that width, and only then run rhx init',
  ];
};

/** what it waits for ends by its wall, or is told of as one that hangs */
const asCureOfAlive = (
  input: { pair: MechSockPairOpen },
  look: MechNoticeLook,
): string[] => {
  const { trigg8, recipient, installed } = input.pair;
  const alive = look.alive.find(
    (one) =>
      one.clone === recipient.clone &&
      (one.trigg8 === trigg8 ||
        (one.skill === installed?.skill && one.trigg.startsWith('sock://'))),
  );
  if (!alive) return ['what it waited for is over', INIT];
  const wall = alive.limits['time.wall'] ?? null;
  const ends =
    wall && alive.since
      ? addDuration(alive.since, { milliseconds: wall.count })
      : null;
  return [
    `it waits for ${alive.slug}, alive ${asSinceText(alive.since)}`,
    ends
      ? `its wall ends at ${ends}, and these are served as it ends`
      : 'it has no time.wall, so it may never end. these are served as it does',
  ];
};

/** what would say whether it is still wanted can't be read, or says that it isn't (F266) */
const asCureOfUnseen = (
  input: { pair: MechSockPairOpen },
  look: MechNoticeLook,
): string[] => {
  const { installed } = input.pair;
  if (!installed) return [INIT];
  const { pairs } = asMechTriggsPaired({
    installed: look.units.flatMap(({ triggs }) => triggs),
    declared: look.view.declared,
  });
  const declared =
    pairs.find((one) => one.installed === installed)?.declared ?? null;
  const sight = getOneMechTriggSight({ installed, declared, view: look.view });
  return asLinesOfSight({ sight, look });
};

const asLinesOfSight = (input: {
  sight: MechTriggSight;
  look: MechNoticeLook;
}): string[] => {
  const { sight, look } = input;
  if (sight.word !== 'unseen') return ['it is in view again', INIT];
  if (sight.cause === 'role')
    return [
      look.view.tree === null
        ? 'solve = mend .agent/actors.yml first, which says who has its role'
        : 'solve = mend its mech.yml first, which says whether it is there',
      'then run rhx init',
    ];
  return [
    sight.cause === 'filter'
      ? 'this checkout has that trigg with another filter'
      : "this checkout hasn't that trigg",
    'on its way through, as in a rebase: leave it. once the trigg is back, the next event or rhx init has these served',
    'taken out for good: run rhx init',
  ];
};

const asSinceText = (since: IsoTimeStamp | null): string =>
  since === null ? 'for longer than this box can say' : `since ${since}`;
