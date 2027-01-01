import type { IsoTimeStamp } from 'iso-time';

import { daoMechRoomWanted } from '@src/access/daos/daoMechRoomWanted';
import { daoMechSockEvent } from '@src/access/daos/daoMechSockEvent';
import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import type { MechSockRecipientRef } from '@src/domain.objects/mech/MechSockEventRecord';
import type { MechSockWord } from '@src/domain.objects/mech/MechSockWakeSent';
import { getAllMechInvocationsAlive } from '@src/domain.operations/mech/invocation/getAllMechInvocationsAlive';
import { getAllMechRoomLeft } from '@src/domain.operations/mech/invocation/getAllMechRoomLeft';

import {
  asMechSockRoundPlan,
  type MechRoomFree,
  type MechSockPairDue,
} from './asMechSockRoundPlan';
import type { MechSockPairDid } from './execMechSockPairOwed';
import { isMechSockCauseRoom } from './isMechSockCauseRoom';
import { setMechSockEventsPicked } from './setMechSockEventsPicked';
import { withMechSockPairTurn } from './withMechSockPairTurn';

/**
 * .what = one pair, as a wake starts it
 */
export interface MechSockPairToRun {
  recipient: MechSockRecipientRef;
  trigg8: string;
  word: MechSockWord;
}

/** how a wake has a pair run: here, or by a process of its own */
export interface ContextMechSockStart {
  here: (pair: MechSockPairToRun) => Promise<MechSockPairDid>;
  apart: (pair: MechSockPairToRun) => Promise<MechSockPairDid>;
}

type Due = MechSockPairToRun & MechSockPairDue;

/**
 * .what = each pair of a sock that has an event owed, run: side by side, and no more than there is room for
 * .why = one slow trigg never delays its peer (F199). and of ten that wait for one place, nine would each be a
 *   start of bun for naught (F311)
 *
 * .note = `of` is each trigg that it looks at, by name: for a place that freed, the ones that waited there; null
 *   → every one that is owed aught
 * .note = one that waits still leaves its name at the width that is short, before any other is started. so no place
 *   frees unseen
 */
export const execMechSockRound = async (
  input: {
    trigg: MechSockRecipientRef['trigg'];
    of: string[] | null;
    word: MechSockWord;
  },
  context: ContextMechSock & { start: ContextMechSockStart },
): Promise<{ began: number }> => {
  const { trigg, of, word } = input;
  const { tree, runtime } = context.places;

  // whom is an event owed to, and by which trigg?
  const pairs = daoMechSockEvent.get
    .recipientsOpen({ tree: tree.tree, trigg })
    .flatMap((recipient) => {
      const { events } = daoMechSockEvent.get.open({
        tree: tree.tree,
        ...recipient,
      });
      const owed = events.flatMap(({ triggs }) =>
        Object.entries(triggs).flatMap(([trigg8, { status }]) =>
          status === 'kept' ? [trigg8] : [],
        ),
      );
      return [...new Set(owed)].flatMap((trigg8) =>
        of && !of.includes(trigg8) ? [] : [{ recipient, trigg8 }],
      );
    });

  // each name of theirs goes first. whatever waits still leaves its own again
  if (runtime !== null) {
    const names = new Set(of ?? pairs.flatMap(({ trigg8 }) => [trigg8]));
    const alive = getAllMechInvocationsAlive({ runtime });
    for (const { trigg8, invocation, path } of daoMechRoomWanted.get.all({
      runtime,
    }))
      if (names.has(trigg8) && !alive.some(({ slug }) => slug === invocation))
        daoMechRoomWanted.del({ path });
  }

  // which of them may run, and what does each wait for?
  const free: MechRoomFree = {};
  const dues: Due[] = [];
  for (const { recipient, trigg8 } of pairs) {
    const pair = { trigg8, clone: recipient.clone };
    const looked = await withMechSockPairTurn(
      { pair, word, runtime },
      (widest) =>
        setMechSockEventsPicked(
          { recipient, trigg8, word: widest, had: new Set() },
          context,
        ),
    );
    if (looked.turn === 'peer' || looked.output.word !== 'picked') continue;
    const { events, trigg: found } = looked.output;
    const since: IsoTimeStamp | undefined = events[0]?.observedAt;
    if (since === undefined) continue;
    const { skill, role } = found.installed;
    const room = getAllMechRoomLeft({ skill, trigg, role }, tree);
    for (const { width, free: left } of room) free[width] = left;
    const isWaiter = events.every(({ triggs }) => {
      const at = triggs[trigg8];
      return at !== undefined && isMechSockCauseRoom(at);
    });
    dues.push({
      recipient,
      trigg8,
      word: looked.word,
      since,
      widths: room.flatMap(({ width }) => [width]),
      waitsFor: isWaiter ? 'room' : 'naught',
    });
  }

  // as many as there is room for, the rest by a name at the width that is short
  let plan = asMechSockRoundPlan({ pairs: dues, free });
  const leaveNames = (): void => {
    for (const { pair, short } of plan.wait)
      if (runtime !== null)
        daoMechRoomWanted.set.findsert({
          runtime,
          width: short,
          trigg8: pair.trigg8,
          invocation: null,
        });
  };
  leaveNames();
  const isAlone = dues.length === 1;
  let began = 0;
  const run = async (pair: Due): Promise<void> => {
    const { recipient, trigg8 } = pair;
    const did = await context.start[isAlone ? 'here' : 'apart']({
      recipient,
      trigg8,
      word: pair.word,
    });
    if (did === 'began') began += 1;
    if (did !== 'neither') return;

    // it took no place after all, so that is the next one's
    const back = { ...plan.free };
    for (const width of pair.widths) {
      const left = back[width];
      if (typeof left === 'number') back[width] = left + 1;
    }
    plan = asMechSockRoundPlan({
      pairs: plan.wait.flatMap((one) => [one.pair]),
      free: back,
    });
    leaveNames();
    await Promise.all(Array.from(plan.start, run));
  };
  await Promise.all(Array.from(plan.start, run));
  return { began };
};
