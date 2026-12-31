import type { CloneExchangeIntakeRecord } from '@src/domain.objects/CloneExchangeIntakeRecord';

/**
 * .what = where a cursor would go, read against the records the intake keeps
 * .why = the move guards (an id the intake never kept, a move back) and the count absorbed all come from
 *   the places of two ids in one list; one name for that read keeps the cursor op a plain sequence
 *
 * .note = a cursor that names no kept record (none yet, or pruned) sits before the first record
 */
export const asCloneExchangeIntakeCursorMove = (input: {
  records: CloneExchangeIntakeRecord[];
  was: string | null;
  through: string;
}): {
  isThroughKept: boolean;
  isBackward: boolean;
  isSame: boolean;
  absorbed: number;
} => {
  const indexWas = input.was
    ? input.records.findIndex((record) => record.id === input.was)
    : -1;
  const indexThrough = input.records.findIndex(
    (record) => record.id === input.through,
  );
  return {
    isThroughKept: indexThrough >= 0,
    isBackward: indexThrough < indexWas,
    isSame: indexThrough === indexWas,
    absorbed: indexThrough - indexWas,
  };
};
