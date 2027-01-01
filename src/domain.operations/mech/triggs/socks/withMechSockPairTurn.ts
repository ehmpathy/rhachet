import { daoMechSockPairMark } from '@src/access/daos/daoMechSockPairMark';
import {
  MECH_SOCK_WORDS,
  type MechSockWord,
} from '@src/domain.objects/mech/MechSockWakeSent';
import { asMechLockPath } from '@src/domain.operations/mech/tree/asMechLockPath';
import { withFileLockIfFree } from '@src/infra/lock/withFileLockIfFree';

/**
 * .what = one trigg and one recipient of it: its events run one invocation at a time
 */
export interface MechSockPair {
  trigg8: string;

  /** the clone, by its full serial; null for the tree */
  clone: string | null;
}

/**
 * .what = do a pair's work where no one is at it, or leave word for whoever is
 * .why = an event that comes as a wake is at work is run by that wake, and none is stranded between two: whoever
 *   finds the lock taken leaves its word first, and then tries once more. whoever had it looks for words after it
 *   lets go (F234, F307)
 *
 * .note = `logic` is given the widest word there is, and is asked again for each that came meanwhile. what it
 *   gave last comes back, with the widest word it was given in all
 */
export const withMechSockPairTurn = async <T>(
  input: { pair: MechSockPair; word: MechSockWord; runtime: string | null },
  logic: (word: MechSockWord) => Promise<T>,
): Promise<
  { turn: 'ours'; output: T; word: MechSockWord } | { turn: 'peer' }
> => {
  const { pair, word, runtime } = input;
  if (runtime === null)
    return { turn: 'ours', output: await logic(word), word };
  const lock = asMechLockPath({
    dir: runtime,
    of: { kind: 'sock-pair', name: `${pair.trigg8} ${pair.clone ?? 'tree'}` },
  });
  const attempt = (own: MechSockWord[]) =>
    withFileLockIfFree({ path: lock }, async () => {
      const marks = daoMechSockPairMark.get.all({ lock });
      for (const mark of marks) daoMechSockPairMark.del({ lock, word: mark });
      const widest = asWidest([...own, ...marks]);
      return widest && { output: await logic(widest), word: widest };
    });

  // a peer is at it: our word is there before we look again, so one of the two sees it
  const first = await attempt([word]);
  if (first.lock === 'peer') daoMechSockPairMark.set.upsert({ lock, word });
  let turn = first.lock === 'peer' ? await attempt([]) : first;
  if (turn.lock === 'peer') return { turn: 'peer' };

  // and whoever came meanwhile has left theirs. each peer leaves one and ends, so there is a pass more per peer
  // that came, and never one for naught. a count of passes would leave the last peer's event to no one
  // .note = deliberate mutation: `turn` and `last` are of the pass before
  let last = turn.output;
  while (daoMechSockPairMark.get.all({ lock }).length > 0) {
    turn = await attempt([]);
    if (turn.lock === 'peer') break;
    if (!turn.output) continue;
    const words = [...(last ? [last.word] : []), turn.output.word];
    last = {
      output: turn.output.output,
      word: asWidest(words) ?? turn.output.word,
    };
  }

  // a peer that got in between has done what our word asked for
  return last ? { turn: 'ours', ...last } : { turn: 'peer' };
};

const asWidest = (words: MechSockWord[]): MechSockWord | null =>
  MECH_SOCK_WORDS.filter((word) => words.includes(word)).at(-1) ?? null;
