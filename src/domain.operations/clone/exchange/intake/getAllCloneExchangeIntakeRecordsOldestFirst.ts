import type { CloneExchangeIntakeRecord } from '@src/domain.objects/CloneExchangeIntakeRecord';

/**
 * .what = the records ordered by the time of the turn, then by byte within a transcript
 * .why = transcripts are read one after the next, so a closed session's tail and the live session's turn
 *   arrive in file order; a consumer reads the intake oldest first, across every transcript
 */
export const getAllCloneExchangeIntakeRecordsOldestFirst = (input: {
  records: CloneExchangeIntakeRecord[];
}): CloneExchangeIntakeRecord[] =>
  [...input.records].sort((a, b) => {
    if (a.at !== b.at) return a.at < b.at ? -1 : 1;
    if (a.transcript !== b.transcript)
      return a.transcript < b.transcript ? -1 : 1;
    return a.byte - b.byte;
  });
