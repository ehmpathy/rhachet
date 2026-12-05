import type { IsoTimeStamp } from 'iso-time';

import type { CloneExchangeIntakeRecord } from '@src/domain.objects/CloneExchangeIntakeRecord';

import { appendFileSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { asCloneExchangeIntakeJsonl } from './asCloneExchangeIntakeJsonl';
import { getAllCloneExchangeIntakeDayFileNamesOfRecords } from './getAllCloneExchangeIntakeDayFileNamesOfRecords';
import { getAllCloneExchangeIntakeRecordIdsOfDayFile } from './getAllCloneExchangeIntakeRecordIdsOfDayFile';
import { getAllCloneExchangeIntakeRecordsNewToDayFile } from './getAllCloneExchangeIntakeRecordsNewToDayFile';

/**
 * .what = append records to the UTC day file of their arrival, each id once
 * .why = the intake is an append-only log, one file per UTC day of arrival; the id is a hash of
 *   transcript and byte, so a record read twice (a reseed, a retry) lands once
 *
 * .note = each file is private (mode 0600): it keeps the human's words verbatim
 * .note = returns the count appended; a record whose id the day file already keeps is skipped
 * .note = the file follows the arrival, never the turn: a late-read turn lands in a file that sorts after
 *   every file a cursor has passed
 */
export const setCloneExchangeIntakeRecords = (input: {
  intakeDir: string;
  records: CloneExchangeIntakeRecord[];
  arrivedAt: IsoTimeStamp;
}): { appended: number } => {
  // append what each day file lacks
  const recordsAppended = getAllCloneExchangeIntakeDayFileNamesOfRecords({
    records: input.records,
    arrivedAt: input.arrivedAt,
  }).flatMap((nameOfArrival) => {
    // day-file names only grow: a clock stepped back lands in the newest file, never an older one a cursor passed
    const name = getOneDayFileNameNewest({
      intakeDir: input.intakeDir,
      nameOfArrival,
    });
    const path = join(input.intakeDir, name);
    const idsKept = getAllCloneExchangeIntakeRecordIdsOfDayFile({ path });
    const recordsNew = getAllCloneExchangeIntakeRecordsNewToDayFile({
      records: input.records,
      idsKept,
    });
    if (!recordsNew.length) return [];

    // a killed writer may have left a torn last line; end it, so the next record starts on its own line
    const textTornTail = asTextToEndTornTail({ path });
    appendFileSync(
      path,
      `${textTornTail}${asCloneExchangeIntakeJsonl({ values: recordsNew })}`,
      { mode: 0o600 },
    );
    return recordsNew;
  });
  return { appended: recordsAppended.length };
};

/**
 * .what = the later of the arrival's day file and the newest day file the intake keeps
 * .why = the invariant "day-file names only grow" keeps a cursor, a position in the sorted day files, from
 *   a miss of a record after a backward clock step
 */
const getOneDayFileNameNewest = (input: {
  intakeDir: string;
  nameOfArrival: string;
}): string => {
  if (!existsSync(input.intakeDir)) return input.nameOfArrival;
  const names = readdirSync(input.intakeDir).filter((name) =>
    /^\d{4}-\d{2}-\d{2}\.jsonl$/.test(name),
  );
  return [...names, input.nameOfArrival].sort().at(-1)!;
};

/**
 * .what = the newline that ends a day file's torn last line, or none when the file ends clean
 */
const asTextToEndTornTail = (input: { path: string }): string => {
  if (!existsSync(input.path)) return '';
  const text = readFileSync(input.path, 'utf8');
  return text.length && !text.endsWith('\n') ? '\n' : '';
};
