import type { IsoTimeStampRange } from 'iso-time';

import type { MechLedgerEntry } from '@src/domain.objects/MechLedgerEntry';

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { asMechLedgerEntryOfJsonLine } from './asMechLedgerEntryOfJsonLine';
import { isMechLedgerDayFileOfRange } from './isMechLedgerDayFileOfRange';
import { isMechLedgerEntryOfRange } from './isMechLedgerEntryOfRange';

/**
 * .what = every ledger entry within a window, from the day files that span it
 * .why = the `roles mech` verbs grade lines on what their hooks spent in that window
 *
 * .note = a day file outside the window is never opened; an entry outside it is dropped
 * .note = a line that is no entry is counted as `linesUnread`, never thrown: the ledger is a lens
 * .note = an absent dir reads as no entries and no files
 */
export const getAllMechLedgerEntries = (input: {
  ledgerDir: string;
  range: IsoTimeStampRange;
}): { entries: MechLedgerEntry[]; files: string[]; linesUnread: number } => {
  if (!existsSync(input.ledgerDir))
    return { entries: [], files: [], linesUnread: 0 };

  // the day files the window spans
  const files = readdirSync(input.ledgerDir)
    .filter((name) => isMechLedgerDayFileOfRange({ name, range: input.range }))
    .sort();

  // each line of each file, as an entry within the window
  const lines = files.flatMap((name) =>
    readFileSync(join(input.ledgerDir, name), 'utf-8')
      .split('\n')
      .filter((line) => line.trim().length > 0),
  );
  const parsed = lines.map((line) => asMechLedgerEntryOfJsonLine({ line }));

  // the entries within the window
  const entries = parsed.filter(
    (entry): entry is MechLedgerEntry =>
      !!entry && isMechLedgerEntryOfRange({ entry, range: input.range }),
  );
  const linesUnread = parsed.filter((entry) => entry === null).length;
  return { entries, files, linesUnread };
};
