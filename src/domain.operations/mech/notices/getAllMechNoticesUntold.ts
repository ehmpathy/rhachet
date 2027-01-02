import type { MechNoticeTold } from '@src/access/daos/daoMechNoticesTold';
import type {
  MechNoticeFound,
  MechNoticeKind,
  MechNoticeMoment,
} from '@src/domain.objects/mech/MechNoticeFact';

import type { MechNoticeKindSpec } from './MECH_NOTICE_KINDS';

/**
 * .what = what to do about one fact now
 */
interface Choice {
  fact: MechNoticeFound;
  word: 'tell' | 'quiet';

  /** its line from now on, once it was told; null where it has none */
  line: MechNoticeTold | null;

  /** the line it had, where that still counts */
  before: MechNoticeTold | null;
}

/**
 * .what = of what is so here, what this clone is to be told now, and what its turn was told once that is done
 * .why = a stop that is refused goes on in the same turn, and stops again. so each fact refuses a turn once, or it
 *   would never end; and what is new since is told at the very next stop (F255)
 *
 * .note = a boot tells all, to a brain that may have forgotten. a turn's first stop does too, but for what a clone
 *   is told once in all (F299). a later one tells what has no line, and once more what someone asked about since (F268)
 * .note = `whole` is what was told once all of it was printed; `brain`, once the brain's part alone was: then the
 *   person's part waits, and is told by a later stop
 * .note = `told: null`: no one can say what this turn was told. so a later stop tells only what goes as it is told,
 *   and keeps no lines
 */
export const getAllMechNoticesUntold = (
  input: {
    found: MechNoticeFound[];
    told: MechNoticeTold[] | null;
    moment: MechNoticeMoment;
  },
  context: {
    kinds: Record<MechNoticeKind, Pick<MechNoticeKindSpec, 'often'>>;
  },
): {
  untold: MechNoticeFound[];
  told: { whole: MechNoticeTold[]; brain: MechNoticeTold[] } | null;
} => {
  const { moment, told } = input;
  const isBlind = moment === 'turn-later' && told === null;
  const choices = input.found.flatMap((fact): Choice[] => {
    if (fact.stand === 'covered') return [];
    const { often } = context.kinds[fact.kind];
    if (often === 'once')
      return [{ fact, word: 'tell', line: null, before: null }];
    if (isBlind) return [];
    const one = told?.find(
      ({ kind, about }) => kind === fact.kind && about === fact.about,
    );
    const isCarried =
      moment === 'turn-later' ||
      (moment === 'turn-first' && often === 'once-per-clone');
    return [asChoice({ fact, before: (isCarried && one) || null })];
  });
  return {
    untold: choices.flatMap(({ fact, word }) =>
      word === 'tell' ? [fact] : [],
    ),
    told: isBlind
      ? null
      : {
          whole: choices.flatMap(({ line }) => (line ? [line] : [])),
          brain: choices.flatMap(({ fact, line, before }) => {
            const kept = fact.to === 'person' ? before : line;
            return kept ? [kept] : [];
          }),
        },
  };
};

const asChoice = (input: {
  fact: MechNoticeFound;
  before: MechNoticeTold | null;
}): Choice => {
  const { fact, before } = input;
  const { kind, about, lastAsk } = fact;
  if (fact.stand === 'quiet')
    return { fact, word: 'quiet', line: before, before };
  if (!before) {
    const line: MechNoticeTold = { kind, about, lastAsk, asks: 'one' };
    return { fact, word: 'tell', line, before };
  }

  // someone asked about it since, and it is so again. a third time in one turn is let be, or a retry that fails
  //   each time would have this turn go on for ever
  if (before.lastAsk === lastAsk || before.asks === 'again')
    return { fact, word: 'quiet', line: before, before };
  const line: MechNoticeTold = { kind, about, lastAsk, asks: 'again' };
  return { fact, word: 'tell', line, before };
};
