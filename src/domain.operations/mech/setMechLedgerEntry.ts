import { asIsoDateStamp } from 'iso-time';

import type { MechLedgerEntry } from '@src/domain.objects/MechLedgerEntry';

import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { asEpochSecondsOfIsoTimeStamp } from './asEpochSecondsOfIsoTimeStamp';
import { MECH_LEDGER_KEY_MAX } from './assertMechLedgerKeyFits';

/**
 * .what = append one run to the run ledger, as the dispatcher appends a hook's run
 * .why = a unit runs outside the dispatcher; its run must reach the same ledger the trip and the
 *   `roles mech` verbs read, in the same shape, or it is never seen
 *
 * .note = an intrinsic append: the ledger is the record of every run, so a second call is a
 *   second run, never a duplicate to converge on
 * .note = the day file is `<ledger dir>/<UTC day>.jsonl`; one `appendFileSync`, one line
 * .note = the repo fallback dir (`.agent/.mech/ledger`) gets a `.gitignore` of `*`, as the
 *   dispatcher writes it, so it stays untracked
 */
export const setMechLedgerEntry = (input: {
  ledgerDir: string;
  entry: MechLedgerEntry;
}): void => {
  const { entry } = input;
  const day = asIsoDateStamp(entry.at);
  mkdirSync(input.ledgerDir, { recursive: true });

  // the fallback dir stays untracked
  const isFallback = input.ledgerDir.endsWith(
    join('.agent', '.mech', 'ledger'),
  );
  const gitignorePath = join(dirname(input.ledgerDir), '.gitignore');
  if (isFallback && !existsSync(gitignorePath))
    writeFileSync(
      gitignorePath,
      '# .what = the run ledger of a clone with no actor dir: local data, never source\n*\n',
    );

  // the entry, one line
  appendFileSync(
    join(input.ledgerDir, `${day}.jsonl`),
    `${JSON.stringify({
      mech: entry.mech.slice(0, MECH_LEDGER_KEY_MAX),
      at: asEpochSecondsOfIsoTimeStamp({ at: entry.at }),
      event: entry.event,
      exit: entry.exit,
      cpu: entry.cpu,
      wall: entry.wall,
      delegated: entry.delegated ? 1 : 0,
      struck: entry.struck ? 1 : 0,
      load1: entry.load1,
      ...(entry.cut !== null && { cut: entry.cut }),
    })}\n`,
  );
};
