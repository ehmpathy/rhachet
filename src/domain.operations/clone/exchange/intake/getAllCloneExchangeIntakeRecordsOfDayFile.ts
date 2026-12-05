import { CloneExchangeIntakeRecord } from '@src/domain.objects/CloneExchangeIntakeRecord';

import { readFileSync } from 'node:fs';

/**
 * .what = the records of one day file, in append order
 * .why = a day file is jsonl, one record a line
 *
 * .note = a line that is not json (a torn append from a killed writer) is skipped: one bad line must
 *   not deafen every consumer behind it. only a json syntax fault is skipped; any other fault surfaces
 */
export const getAllCloneExchangeIntakeRecordsOfDayFile = (input: {
  path: string;
}): CloneExchangeIntakeRecord[] =>
  readFileSync(input.path, 'utf8')
    .split('\n')
    .filter((line) => line.trim())
    .flatMap((line) => {
      const record = asCloneExchangeIntakeRecordOfLine({ line });
      return record ? [record] : [];
    });

/**
 * .what = the record one day file line carries, or null when the line is a torn append
 */
const asCloneExchangeIntakeRecordOfLine = (input: {
  line: string;
}): CloneExchangeIntakeRecord | null => {
  try {
    return new CloneExchangeIntakeRecord(JSON.parse(input.line));
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
};
