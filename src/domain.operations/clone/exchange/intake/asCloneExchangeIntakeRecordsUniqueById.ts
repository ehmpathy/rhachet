import type { CloneExchangeIntakeRecord } from '@src/domain.objects/CloneExchangeIntakeRecord';

/**
 * .what = the records of a list, each id once, the first copy kept
 * .why = the intake keeps each id once, yet an append retried after a crash may land the same id in a
 *   second day file (the retry arrived on a later UTC day). a cursor finds its place by the first copy of
 *   an id, so a second copy past it would hand the consumer the same turn at every stop; the one reader
 *   of the intake drops it, so every caller inherits "each id appears once"
 */
export const asCloneExchangeIntakeRecordsUniqueById = (input: {
  records: CloneExchangeIntakeRecord[];
}): CloneExchangeIntakeRecord[] => {
  const idsSeen = new Set<string>();
  return input.records.filter((record) => {
    if (idsSeen.has(record.id)) return false;
    idsSeen.add(record.id);
    return true;
  });
};
