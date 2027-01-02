import { daoMechSockPairBatch } from '@src/access/daos/daoMechSockPairBatch';
import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type {
  MechSockEventAtTrigg,
  MechSockEventRecord,
  MechSockRecipientRef,
} from '@src/domain.objects/mech/MechSockEventRecord';
import type { MechSockWord } from '@src/domain.objects/mech/MechSockWakeSent';
import { execMechInvocation } from '@src/domain.operations/mech/invocation/execMechInvocation';
import { withDiskRefusalAsNull } from '@src/infra/filesystem/withDiskRefusalAsNull';

import { asMechSockWent } from './asMechSockWent';
import { genMechSockWalk, type MechSockWent } from './genMechSockWalk';
import { getOneMechSockPairBlock } from './getOneMechSockPairBlock';
import { isMechSockCauseRoom } from './isMechSockCauseRoom';
import { setMechSockEventsAtTrigg } from './setMechSockEventsAtTrigg';
import {
  type MechSockPicked,
  setMechSockEventsPicked,
} from './setMechSockEventsPicked';
import { withMechSockPairTurn } from './withMechSockPairTurn';

/**
 * .what = what came of one pair in one wake
 *
 * .note = `began`: an invocation of it did. `no-room`: its gate found none. `neither`: it had naught to run, it may
 *   not run, or a peer is at it
 */
export type MechSockPairDid = 'began' | 'no-room' | 'neither';

/** how the last invocation of this wake that had an event ended, where that was bad or cut short */
interface HadBadly {
  exid: string;
  end: Pick<MechSockEventAtTrigg, 'cause' | 'invocation'>;

  /** `never`: the skill's own word, of this one event, that no later try will do */
  later: 'maybe' | 'never';
}

type Batch = Extract<MechSockPicked, { word: 'picked' }>;

/**
 * .what = all that one trigg owes one recipient, run: a batch at a time, the oldest first
 * .why = one at a time, from the pick to the word of how it went, so no event is ever had by two (F152)
 *
 * .note = an event has at most one try in a wake, and one more each time someone asks (F234)
 * .note = `served` and a spent try are written as soon as they are known, or a wake that is killed would lose
 *   them. what a bad batch said of the rest is written as that batch is done with
 */
export const execMechSockPairOwed = async (
  input: {
    recipient: MechSockRecipientRef;
    trigg8: string;
    word: MechSockWord;
  },
  context: ContextMechSock & {
    /** rhachet's own lines of each invocation, for the journal */
    tell: (said: string) => void;
  },
): Promise<MechSockPairDid> => {
  const { recipient, trigg8 } = input;
  const { clone } = recipient;
  let did: MechSockPairDid = 'neither';

  // an event that an invocation of this wake had isn't had again, till someone asks
  let had = new Set<string>();
  const setAt = (
    exids: string[],
    asNext: (exid: string, at: MechSockEventAtTrigg) => MechSockEventAtTrigg,
  ): Promise<void> =>
    setMechSockEventsAtTrigg({ recipient, trigg8, exids, asNext }, context);

  /** a batch, and its parts where it goes badly. `stop`: this wake is done with the pair, whatever is left */
  const walk = async (batch: Batch): Promise<'go-on' | 'stop'> => {
    let hadBadly: HadBadly[] = [];

    /** how it ended, and one try more where that is spent */
    const settle = async (of: { exids: string[]; tries: 0 | 1 }) => {
      const settled = hadBadly.filter(({ exid }) => of.exids.includes(exid));
      hadBadly = hadBadly.filter((one) => !settled.includes(one));
      await setAt(of.exids, (exid, at) => {
        const one = settled.find((had) => had.exid === exid);
        const tries = at.tries + of.tries;
        const isOver =
          of.tries === 1 &&
          (tries >= MECH_BUILTIN_LIMITS.socks.sockTries ||
            one?.later === 'never');
        return {
          ...at,
          ...one?.end,
          tries,
          status: isOver ? 'failed' : at.status,
        };
      });
    };

    /** one invocation of these, and what it says of them */
    const run = async (of: {
      trigg: Batch['trigg'];
      exids: string[];
      strikes: 'yes' | 'no';
    }): Promise<MechSockWent | 'undone'> => {
      const { declared, installed, skill, args } = of.trigg;
      const exids = new Set(of.exids);
      const lines = batch.events.flatMap(({ exid, line }) =>
        exids.has(exid) ? [`${line}\n`] : [],
      );

      // whoever asks who waits behind it has to know which ones it has. a disk that refuses costs that word alone
      const { runtime } = context.places;
      if (runtime !== null)
        withDiskRefusalAsNull(() =>
          daoMechSockPairBatch.set.upsert({
            ...{ runtime, trigg8, clone },
            exids: of.exids,
          }),
        );
      const ran = execMechInvocation({
        skill,
        args,
        trigg: {
          kind: 'sock',
          address: recipient.trigg,
          invoke: declared.invoke,
          role: installed.role,
          trigg8,
          strikes: of.strikes,
        },
        clone,
        stdin: { text: lines.join('') },
        stdout: 'inherit',
      });
      if (ran.said) context.tell(ran.said);
      const told = asMechSockWent(ran);
      const invocation = ran.slug;
      if (told.went === 'well' || told.begun === 'yes') {
        did = 'began';
        for (const exid of of.exids) had.add(exid);
      }
      if (told.went === 'well') {
        hadBadly = hadBadly.filter(({ exid }) => !exids.has(exid));
        await setAt(of.exids, (_, at) => ({
          ...at,
          status: 'served',
          cause: null,
          invocation,
        }));
        return 'well';
      }

      // it never began, so what an earlier one said of an event stands
      if (told.begun === 'no') {
        if (did !== 'began' && isMechSockCauseRoom(told)) did = 'no-room';
        const hadBefore = new Set(hadBadly.flatMap(({ exid }) => [exid]));
        await setAt(
          of.exids.filter((exid) => !hadBefore.has(exid)),
          (_, at) => ({ ...at, cause: told.cause }),
        );
        return 'undone';
      }
      hadBadly = [
        ...hadBadly.filter(({ exid }) => !exids.has(exid)),
        ...of.exids.flatMap((exid) => [
          {
            exid,
            end: { cause: told.cause, invocation },

            // of many events, no code says which one it is about
            later: of.exids.length === 1 ? told.later : ('maybe' as const),
          },
        ]),
      ];
      return told.went;
    };

    const steps = genMechSockWalk({
      events: asEventsOfWalk({ events: batch.events, trigg8 }),
    });
    const goThrough = async (): Promise<'go-on' | 'stop'> => {
      let { trigg } = batch;
      let step = steps.next();
      while (!step.done) {
        if (step.value.do === 'spend') {
          await settle({ exids: step.value.exids, tries: 1 });
          step = steps.next();
          continue;
        }

        // between two of a split its trigg may change, or go. what it still owes is then for the next pick
        if (step.value.exids.length < batch.events.length) {
          const block = await getOneMechSockPairBlock(
            { pair: { trigg8, clone } },
            context,
          );
          if (block.word !== 'free') return 'stop';
          trigg = block.trigg;
        }
        const went = await run({ trigg, ...step.value });
        if (went === 'undone') return 'stop';
        step = steps.next(went);
      }
      return step.value === 'outage' ? 'stop' : 'go-on';
    };
    const end = await goThrough();
    await settle({
      exids: hadBadly.flatMap(({ exid }) => [exid]),
      tries: 0,
    });
    return end;
  };

  await withMechSockPairTurn(
    {
      pair: { trigg8, clone },
      word: input.word,
      runtime: context.places.runtime,
    },
    async (word) => {
      if (word === 'ask') had = new Set();
      const pick = () =>
        setMechSockEventsPicked({ recipient, trigg8, word, had }, context);
      for (;;) {
        const picked = await pick();
        if (picked.word !== 'picked') return;
        const most = picked.trigg.declared.eventsMost ?? 1;
        const events = picked.events.slice(0, most);
        const end = await walk({ ...picked, events });

        // done with, but for a trigg that went meanwhile: what it still owes is given up on by whoever is here
        if (end === 'stop') {
          await pick();
          return;
        }
      }
    },
  );
  return did;
};

/** one more bad try is the last of an event that has had the rest */
const asEventsOfWalk = (input: {
  events: MechSockEventRecord[];
  trigg8: string;
}): { exid: string; left: 'more' | 'last' }[] =>
  input.events.flatMap(({ exid, triggs }) => {
    const tries = triggs[input.trigg8]?.tries ?? 0;
    const isLast = tries + 1 >= MECH_BUILTIN_LIMITS.socks.sockTries;
    return [{ exid, left: isLast ? 'last' : 'more' }];
  });
