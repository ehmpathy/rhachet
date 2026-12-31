import { ConstraintError } from 'helpful-errors';

import type { CloneExchangeIntakeRecord } from '@src/domain.objects/CloneExchangeIntakeRecord';
import { setFileAtomic } from '@src/infra/setFileAtomic';

import { asCloneExchangeIntakeCursorMove } from './asCloneExchangeIntakeCursorMove';
import { getOneCloneExchangeIntakeCursor } from './getOneCloneExchangeIntakeCursor';
import { getOneCloneExchangeIntakeCursorPath } from './getOneCloneExchangeIntakeCursorPath';

/**
 * .what = move a consumer's cursor forward, through a record it has absorbed
 * .why = an absorb is how a consumer says "done with these"; the next read starts past it
 *
 * .note = an absorb never moves a cursor back: a backward move would hand a consumer turns it already
 *   acted on, so it is refused with the fix named
 * .note = an absorb through the record the cursor already names is a no-op, so a retry converges
 * .note = the stop tolerates a backward move (the cursor already sits further, since an operator moved it
 *   mid-run): the consumer ran to exit 0, so it is absorbed and the cursor stays; the cli never tolerates it
 * .note = the write is a temp file plus a rename, so a reader never sees a torn cursor
 */
export const setCloneExchangeIntakeCursor = (input: {
  intakeDir: string;
  consumer: string;
  through: string;
  records: CloneExchangeIntakeRecord[];
  isBackwardTolerated: boolean;
}): { was: string | null; now: string; absorbed: number } => {
  // the current cursor and where it sits
  const was = getOneCloneExchangeIntakeCursor({
    intakeDir: input.intakeDir,
    consumer: input.consumer,
  }).through;
  const move = asCloneExchangeIntakeCursorMove({
    records: input.records,
    was,
    through: input.through,
  });

  // reject an id the intake does not keep
  if (!move.isThroughKept)
    throw new ConstraintError('no intake record has that id', {
      hint: `see the records past the cursor with \`rhx clone intake get --for ${input.consumer}\``,
      consumer: input.consumer,
      through: input.through,
    });

  // a stop that absorbs a consumer whose cursor an operator already moved further leaves the cursor in place
  if (move.isBackward && input.isBackwardTolerated)
    return { was, now: was ?? input.through, absorbed: 0 };

  // reject a backward move
  if (move.isBackward)
    throw new ConstraintError('an absorb never moves a cursor back', {
      hint: `absorb an id past the cursor; see where it sits with \`rhx clone intake get --for ${input.consumer}\``,
      consumer: input.consumer,
      cursor: was,
      through: input.through,
    });

  // same place: no write
  if (move.isSame) return { was, now: input.through, absorbed: 0 };

  // write the cursor whole
  setFileAtomic(
    {
      path: getOneCloneExchangeIntakeCursorPath(input),
      content: `${input.through}\n`,
    },
    { mode: 0o600 },
  );
  return { was, now: input.through, absorbed: move.absorbed };
};
