import { daoMechLedger } from '@src/access/daos/daoMechLedger';
import type { MechInvocationRecord } from '@src/domain.objects/mech/MechInvocationRecord';
import { getAllJournalLines } from '@src/infra/systemd/getAllJournalLines';

import { isMechRecordWordsKept } from './isMechRecordWordsKept';

/** how many lines of its words are read back, the last ones */
const WORDS_MOST = 1000;

/**
 * .what = what an invocation wrote, or why there is none of it to show
 */
export type MechWords =
  | { kind: 'lines'; lines: string[] }
  | { kind: 'none'; why: 'never-began' | 'not-kept' | 'journal-empty' }
  | { kind: 'none'; why: 'journal-refused'; cause: string };

/**
 * .what = one invocation, by its name: its record, and what it wrote; null where no record has that name
 * .why = a tick or an event has no terminal, so whoever is told that one failed has to read why (F221)
 */
export const getOneMechInvocationSeen = async (input: {
  invocation: string;
}): Promise<{ record: MechInvocationRecord; words: MechWords } | null> => {
  const record = await daoMechLedger.get.one({ slug: input.invocation });
  if (record?.kind !== 'invocation') return null;
  return { record, words: getWords({ record }) };
};

const getWords = (input: { record: MechInvocationRecord }): MechWords => {
  const { record } = input;
  if (record.report === null) return { kind: 'none', why: 'never-began' };
  if (!isMechRecordWordsKept({ record }))
    return { kind: 'none', why: 'not-kept' };
  const asked = getAllJournalLines({
    identifier: `rhachet-${record.slug}`,
    most: WORDS_MOST,
  });
  if (asked.kind === 'refused')
    return { kind: 'none', why: 'journal-refused', cause: asked.cause };
  return asked.lines.length > 0
    ? asked
    : { kind: 'none', why: 'journal-empty' };
};
