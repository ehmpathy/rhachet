import { CloneExchangeIntakeCursor } from '@src/domain.objects/CloneExchangeIntakeCursor';

import { existsSync, readFileSync } from 'node:fs';
import { getOneCloneExchangeIntakeCursorPath } from './getOneCloneExchangeIntakeCursorPath';

/**
 * .what = how far one consumer has absorbed the intake, from `cursor.<consumer>`
 * .why = the cursor decides what a consumer is handed next; each consumer keeps its own
 *
 * .note = a consumer that never absorbed a record has `through: null`, and reads every record
 */
export const getOneCloneExchangeIntakeCursor = (input: {
  intakeDir: string;
  consumer: string;
}): CloneExchangeIntakeCursor => {
  const path = getOneCloneExchangeIntakeCursorPath(input);
  const through = existsSync(path) ? readFileSync(path, 'utf8').trim() : '';
  return new CloneExchangeIntakeCursor({
    consumer: input.consumer,
    through: through || null,
  });
};
