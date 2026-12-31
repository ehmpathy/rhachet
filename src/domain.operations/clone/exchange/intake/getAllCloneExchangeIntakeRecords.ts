import type { CloneExchangeIntakeRecord } from '@src/domain.objects/CloneExchangeIntakeRecord';

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { asCloneExchangeIntakeRecordsUniqueById } from './asCloneExchangeIntakeRecordsUniqueById';
import { getAllCloneExchangeIntakeDayFileNames } from './getAllCloneExchangeIntakeDayFileNames';
import { getAllCloneExchangeIntakeRecordsOfDayFile } from './getAllCloneExchangeIntakeRecordsOfDayFile';

/**
 * .what = every record a clone's intake keeps, oldest first
 * .why = a cursor read and the cli both walk the intake in turn order; day files sort by name,
 *   and lines within a day file are appended in turn order
 */
export const getAllCloneExchangeIntakeRecords = (input: {
  intakeDir: string;
}): CloneExchangeIntakeRecord[] => {
  // an intake never written has no records
  if (!existsSync(input.intakeDir)) return [];

  // each day file, in day order, each id once
  return asCloneExchangeIntakeRecordsUniqueById({
    records: getAllCloneExchangeIntakeDayFileNames({
      intakeDir: input.intakeDir,
    }).flatMap((name) =>
      getAllCloneExchangeIntakeRecordsOfDayFile({
        path: join(input.intakeDir, name),
      }),
    ),
  });
};
