import { MalfunctionError } from 'helpful-errors';
import { type IsoDuration, type IsoTimeStamp, toMilliseconds } from 'iso-time';

import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechBudgetKey } from '@src/domain.objects/mech/MechBudgetKey';
import type {
  MechKeeperEngine,
  MechKeeperEngineReach,
  MechKeeperEngineStandIn,
} from '@src/domain.objects/mech/MechKeeperEngine';
import { setMechSumSlices } from '@src/domain.operations/mech/sum/setMechSumSlices';

import { asMechKeeperEngineText } from './asMechKeeperEngineText';
import { asMechKeeperOutsideText } from './asMechKeeperOutsideText';
import type { ContextMechKeeper } from './genContextMechKeeper';
import { genMechKeeperBox } from './genMechKeeperBox';
import { setMechKeeperOutsideNotice } from './setMechKeeperOutsideNotice';

/**
 * .what = one word of the relay's to the gate it is beside
 *
 * .note = `box`: the invocation goes in there. `quarantined`: its trigg is, by now. `plain`: no box could be
 *   made, so it runs in a node of its own. `ready`: that was all there is to wait for
 */
export type MechKeeperRelayWord =
  | { word: 'box'; node: string }
  | { word: 'quarantined' }
  | { word: 'plain'; why: string }
  | { word: 'unkept'; key: MechBudgetKey }
  | { word: 'env'; name: string; value: string }
  | { word: 'said'; text: string }
  | { word: 'ready' };

/**
 * .what = beside one invocation of a keeper: its box is made, each engine that is here is stood in for, and once
 *   it is over, what it used outside its box is told of
 * .why = the gate is one small program with no systemd, no lock, and no engine's words in it. so all of that is
 *   one child of its own, that is started once and ends with it (F397)
 *
 * .note = none of it stops a keeper: a box that can't be made is a plain node, and an engine that won't answer is
 *   one line
 */
export const execMechKeeperRelay = async (
  input: {
    skill: string;
    trigg: string;
    clone: string | null;

    /** those of its two sums that the gate found not as they are to be */
    sums: string[];
    now: IsoTimeStamp;
  },
  context: {
    keeper: ContextMechKeeper;
    engines: MechKeeperEngine[];
    tell: (word: MechKeeperRelayWord) => void;

    /** done once the invocation is over, with when that was */
    over: Promise<IsoTimeStamp>;
  },
): Promise<void> => {
  const { skill } = input;
  const { keeper, engines, tell } = context;

  // the box is told of first: the gate gives a slow engine more time, and a slow systemd none
  const made = await getMadeOrWhyNot(input, keeper);
  if (made?.kind === 'quarantined') {
    tell({ word: 'quarantined' });
    return tell({ word: 'ready' });
  }

  // no box, so its invocation has a node of its own, as any skill's
  if (made?.kind !== 'open') {
    tell({ word: 'plain', why: made?.why ?? 'it is no keeper by now' });
    return tell({ word: 'ready' });
  }
  tell({ word: 'box', node: made.box.node });
  for (const key of made.unkept) tell({ word: 'unkept', key });

  // all engines are asked at once, and only now: with no box there is naught to ask one for
  const reached = await Promise.all(
    Array.from(engines, async (engine) => ({
      engine,
      reach: await withinEngineWait<MechKeeperEngineReach>({
        work: engine.getOneReach(),
        late: 'mute',
      }),
    })),
  );

  // a stand-in for each whose processes can be put in there
  const standIns: MechKeeperEngineStandIn[] = [];
  for (const { engine, reach } of reached) {
    const standIn =
      reach === 'boxable'
        ? await withinEngineWait({
            work: engine.genStandIn({ box: made.box }),
            late: null,
          })
        : null;
    if (standIn) {
      standIns.push(standIn);
      for (const [name, value] of Object.entries(standIn.env))
        tell({ word: 'env', name, value });
      continue;
    }
    const text = asMechKeeperEngineText({
      skill,
      engine,
      reach: reach === 'boxable' ? 'mute' : reach,
    });
    if (text) tell({ word: 'said', text });
  }
  tell({ word: 'ready' });

  // with none to stand in for, there is naught to stay up for
  const occurredAt = standIns.length > 0 ? await context.over : input.now;
  const outside = await Promise.all(
    Array.from(standIns, (one) =>
      withinEngineWait({ work: one.getAllOutsideBox(), late: [] }),
    ),
  );
  const text = asMechKeeperOutsideText({ skill, outside: outside.flat() });
  if (text) tell({ word: 'said', text });
  setMechKeeperOutsideNotice({
    place: { tree: keeper.tree.tree, runtime: keeper.tree.dir },
    skill,
    text,
    occurredAt,
  });
  await Promise.all(Array.from(standIns, (one) => one.close()));
};

/** its box, the sums above it first; or why systemd would not make one */
const getMadeOrWhyNot = async (
  input: Parameters<typeof genMechKeeperBox>[0] & { sums: string[] },
  context: ContextMechKeeper,
): Promise<
  Awaited<ReturnType<typeof genMechKeeperBox>> | { kind: 'unmade'; why: string }
> => {
  try {
    if (input.sums.length > 0)
      await setMechSumSlices(
        { gitroot: context.tree.tree, slices: input.sums },
        context,
      );
    return await genMechKeeperBox(input, context);
  } catch (error) {
    if (!(error instanceof MalfunctionError)) throw error;
    return { kind: 'unmade', why: error.message };
  }
};

/** what an engine answers, or `late` where it takes longer than any of them may, or fails */
const withinEngineWait = async <T>(input: {
  work: Promise<T>;
  late: T;
}): Promise<T> => {
  const wait: IsoDuration = MECH_BUILTIN_LIMITS.box.engineWait;
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<T>((done) => {
    timer = setTimeout(() => done(input.late), toMilliseconds(wait));
  });
  try {
    return await Promise.race([
      input.work.catch((error: unknown) => {
        if (!(error instanceof MalfunctionError)) throw error;
        return input.late;
      }),
      late,
    ]);
  } finally {
    clearTimeout(timer);
  }
};
