import { daoMechLedger } from '@src/access/daos/daoMechLedger';
import type { MechInvocationRecord } from '@src/domain.objects/mech/MechInvocationRecord';
import { getAllJournalLines } from '@src/infra/systemd/getAllJournalLines';

import { isWordsKept } from './asMechLedgerLine';

/** how many lines of its words are read back, the last ones */
const WORDS_MOST = 1000;

/**
 * .what = one invocation, by its name: its record, and what it wrote; null where no record has that name
 * .why = a tick or an event has no terminal, so whoever is told that one failed has to read why (F221)
 *
 * .note = `none` says why there are no words, where there are none
 */
export const getOneMechInvocationSeen = async (input: {
  invocation: string;
}): Promise<{
  record: MechInvocationRecord;
  words: { lines: string[]; none: string | null };
} | null> => {
  const record = await daoMechLedger.get.one({ slug: input.invocation });
  if (record?.kind !== 'invocation') return null;
  if (record.report === null)
    return {
      record,
      words: { lines: [], none: 'it never began, so it wrote naught' },
    };
  if (!isWordsKept({ record }))
    return {
      record,
      words: {
        lines: [],
        none: "its words went to whoever ran it, and no copy is kept of a call's or a hook's",
      },
    };
  const { lines, none } = getAllJournalLines({
    identifier: `rhachet-${record.slug}`,
    most: WORDS_MOST,
  });
  return {
    record,
    words: {
      lines,
      none:
        lines.length > 0
          ? null
          : (none ??
            'the journal has none by its name. it may have written naught; or the journal dropped them, as it does with its oldest, and with all past some 35,000 lines in 30 s'),
    },
  };
};
