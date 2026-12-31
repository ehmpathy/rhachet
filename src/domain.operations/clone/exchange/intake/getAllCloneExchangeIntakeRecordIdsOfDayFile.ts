import { existsSync } from 'node:fs';
import { getAllCloneExchangeIntakeRecordsOfDayFile } from './getAllCloneExchangeIntakeRecordsOfDayFile';

/**
 * .what = the ids a day file already keeps, none when the file is not yet written
 * .why = an append skips an id the file keeps, so a record read twice lands once
 *
 * .note = the ids are those of the records that parse: a torn line keeps no record, so its id never
 *   shields the turn from the next append
 */
export const getAllCloneExchangeIntakeRecordIdsOfDayFile = (input: {
  path: string;
}): Set<string> => {
  if (!existsSync(input.path)) return new Set();
  return new Set(
    getAllCloneExchangeIntakeRecordsOfDayFile({ path: input.path }).flatMap(
      (record) => [record.id],
    ),
  );
};
