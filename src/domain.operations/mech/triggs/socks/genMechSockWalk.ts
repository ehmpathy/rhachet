/**
 * .what = what a wake does next with a batch of events
 *
 * .note = `run`: one invocation of these. `spend`: each of these has had its try for this wake, and it went badly
 */
export type MechSockWalkStep =
  | {
      do: 'run';
      exids: string[];

      /** may a key that it breaks strike the skill? only as it is of one event, at its last try */
      strikes: 'yes' | 'no';
    }
  | { do: 'spend'; exids: string[] };

/**
 * .what = how the invocation of a `run` went. whoever walks passes it to `next`, and naught for a `spend`
 */
export type MechSockWent = 'well' | 'bad';

/** one event of the batch: `last`, where one more bad try is the end of it */
interface Event {
  exid: string;
  left: 'more' | 'last';
}

type Walk<TEnd> = Generator<MechSockWalkStep, TEnd, MechSockWent | undefined>;

/**
 * .what = a batch of events, one skill → which invocations find the bad ones, and which events spend a try
 * .why = an exit code never says which event of a hundred was the bad one, and neither do we guess. a bad
 *   batch goes on in tenths, so one bad line in 1,000 costs 31 invocations, and an outage 11 (F202, F209, F220)
 *
 * .note = it ends in `outage` where all that it tried failed: whoever walks is done with this pair for now
 * .note = every part of a split bad is no single bad line, it is an upstream that is down. so each event in it
 *   spends one try, but for those at their last: one is given up on only by an invocation of it alone. they go on
 *   by one branch, the oldest that has any, ten of them at most
 * .note = where some of that branch runs well it is no outage after all, and each part is split
 * .note = it asks no disk and no clock, so a test walks it whole
 */
export const genMechSockWalk = function* (input: {
  events: Event[];
}): Walk<'done' | 'outage'> {
  const { events } = input;
  const spent = new Set<string>();

  /** one try per event per wake, however many invocations it takes to find the bad one */
  const spend = function* (group: Event[]): Walk<void> {
    const exids = group.flatMap(({ exid }) => (spent.has(exid) ? [] : [exid]));
    for (const exid of exids) spent.add(exid);
    if (exids.length > 0) yield { do: 'spend', exids };
  };
  const run = function* (group: Event[]): Walk<MechSockWent> {
    const [first, ...others] = group;
    const isLastAlone = others.length === 0 && first?.left === 'last';
    const went = yield {
      do: 'run',
      exids: group.flatMap(({ exid }) => [exid]),
      strikes: isLastAlone ? 'yes' : 'no',
    };
    return went ?? 'bad';
  };
  const runEach = function* (parts: Event[][]): Walk<Event[][]> {
    const bad: Event[][] = [];
    for (const part of parts) if ((yield* run(part)) === 'bad') bad.push(part);
    return bad;
  };

  /** a group that ran badly, taken apart till each bad one in it is alone */
  const split = function* (group: Event[]): Walk<'done' | 'outage'> {
    if (group.length <= 1) {
      yield* spend(group);
      return 'done';
    }
    const parts = asTenths(group);
    const bad = yield* runEach(parts);
    if (bad.length < parts.length) return yield* splitEach(bad);

    // every part is bad
    const isAlone = parts.every((part) => part.length === 1);
    if (isAlone) {
      yield* spend(group);
      return group.some(({ left }) => left === 'last') ? 'outage' : 'done';
    }
    yield* spend(group.filter(({ left }) => left === 'more'));
    const at = parts.findIndex(hasLast);
    const oldest = parts[at];
    if (!oldest) return 'done';
    if (oldest.length === 1) {
      yield* spend(oldest);
      return 'outage';
    }
    const branch = yield* splitLast(oldest.filter(isLast));
    if (branch.word === 'outage') return 'outage';
    return yield* splitEach([
      ...branch.bad,
      oldest.filter((one) => !isLast(one)),
      ...parts.filter((_, n) => n !== at),
    ]);
  };
  const splitEach = function* (groups: Event[][]): Walk<'done' | 'outage'> {
    for (const group of groups)
      if (group.length > 0 && (yield* split(group)) === 'outage')
        return 'outage';
    return 'done';
  };

  /** the one branch of those at their last try: down to ten at most, each by itself */
  const splitLast = function* (
    group: Event[],
  ): Walk<{ word: 'outage' } | { word: 'spread-out'; bad: Event[][] }> {
    const parts = asTenths(group);
    const bad = yield* runEach(parts);
    if (bad.length < parts.length) return { word: 'spread-out', bad };
    const [oldest = []] = parts;
    if (oldest.length > 1) return yield* splitLast(oldest);
    yield* spend(group);
    return { word: 'outage' };
  };

  if ((yield* run(events)) === 'well') return 'done';
  const end = yield* split(events);
  const isSpentWhole = events.length > 1 && spent.size === events.length;
  return isSpentWhole ? 'outage' : end;
};

const isLast = (event: Event): boolean => event.left === 'last';
const hasLast = (part: Event[]): boolean => part.some(isLast);

/** ten parts, as even as they come, each in order; fewer events than that: each by itself */
const asTenths = (group: Event[]): Event[][] => {
  const size = Math.ceil(group.length / 10);
  return Array.from({ length: Math.ceil(group.length / size) }, (_, n) =>
    group.slice(n * size, (n + 1) * size),
  );
};
