import { asIsoTimeStamp } from 'iso-time';

import { CloneExchangeIntakeRecord } from '@src/domain.objects/CloneExchangeIntakeRecord';

/**
 * .what = one intake record, with a sample default for each field the caller leaves out
 * .why = the intake tests seed records of one shape; each case names only the fields it reads
 */
export const genSampleCloneExchangeIntakeRecord = (
  input: { id: string } & Partial<
    Omit<CloneExchangeIntakeRecord, 'id' | 'at'> & { at: string }
  >,
): CloneExchangeIntakeRecord =>
  new CloneExchangeIntakeRecord({
    id: input.id,
    at: asIsoTimeStamp(input.at ?? '2026-12-05T14:02:11.204Z'),
    text: input.text ?? input.id,
    transcript: input.transcript ?? 't1',
    byte: input.byte ?? 0,
    session: input.session ?? 'sess-1',
  });
