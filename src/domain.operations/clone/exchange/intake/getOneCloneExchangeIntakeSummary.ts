import { now } from 'iso-time';

import type { CloneExchangeIntakeCursor } from '@src/domain.objects/CloneExchangeIntakeCursor';

import { asCloneExchangeIntakeDayFileName } from './asCloneExchangeIntakeDayFileName';
import { getAllCloneExchangeIntakeConsumersOfManifest } from './getAllCloneExchangeIntakeConsumersOfManifest';
import { getAllCloneExchangeIntakeRecords } from './getAllCloneExchangeIntakeRecords';
import { getAllCloneExchangeIntakeRecordsPastCursor } from './getAllCloneExchangeIntakeRecordsPastCursor';
import { getOneCloneExchangeIntakeCursor } from './getOneCloneExchangeIntakeCursor';
import { getOneCloneExchangeIntakeTally } from './getOneCloneExchangeIntakeTally';

/**
 * .what = where one clone's intake stands: how many records, the last, and each consumer's cursor
 * .why = `rhx clone intake get` answers "what did the human say, and who has heard it" in one read
 */
export const getOneCloneExchangeIntakeSummary = (input: {
  intakeDir: string;
  manifestPath: string;
}): {
  total: number;
  today: number;
  days: number;
  last: { at: string; text: string } | null;
  consumers: {
    slug: string;
    author: string;
    cursor: CloneExchangeIntakeCursor;
    behind: number;
  }[];
} => {
  const records = getAllCloneExchangeIntakeRecords({
    intakeDir: input.intakeDir,
  });
  return {
    ...getOneCloneExchangeIntakeTally({
      records,
      today: asCloneExchangeIntakeDayFileName({ at: now() }),
    }),
    consumers: getAllCloneExchangeIntakeConsumersOfManifest({
      manifestPath: input.manifestPath,
    }).flatMap((consumer) => {
      const cursor = getOneCloneExchangeIntakeCursor({
        intakeDir: input.intakeDir,
        consumer: consumer.slug,
      });
      return [
        {
          slug: consumer.slug,
          author: consumer.author,
          cursor,
          behind: getAllCloneExchangeIntakeRecordsPastCursor({
            records,
            cursor: cursor.through,
          }).length,
        },
      ];
    }),
  };
};
