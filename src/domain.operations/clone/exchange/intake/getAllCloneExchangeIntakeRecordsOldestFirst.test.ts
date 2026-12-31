import { given, then, when } from 'test-fns';

import { genSampleCloneExchangeIntakeRecord } from '@src/.test/assets/genSampleCloneExchangeIntakeRecord';
import type { CloneExchangeIntakeRecord } from '@src/domain.objects/CloneExchangeIntakeRecord';

import { getAllCloneExchangeIntakeRecordsOldestFirst } from './getAllCloneExchangeIntakeRecordsOldestFirst';

const genRecord = genSampleCloneExchangeIntakeRecord;

const asIds = (records: CloneExchangeIntakeRecord[]) =>
  records.flatMap((record) => [record.id]);

describe('getAllCloneExchangeIntakeRecordsOldestFirst', () => {
  given(
    'records from two transcripts whose uuid order reverses their time order',
    () => {
      const records = [
        genRecord({
          id: 'live',
          at: '2026-12-05T10:00:00.000Z',
          transcript: 'aaa',
          byte: 9,
        }),
        genRecord({
          id: 'closed',
          at: '2026-12-05T09:00:00.000Z',
          transcript: 'zzz',
          byte: 3,
        }),
        genRecord({
          id: 'closed-later',
          at: '2026-12-05T09:00:00.000Z',
          transcript: 'zzz',
          byte: 7,
        }),
      ];

      when('ordered', () => {
        const ordered = getAllCloneExchangeIntakeRecordsOldestFirst({
          records,
        });
        then('the older turn comes first, and a byte breaks a tie', () => {
          expect(asIds(ordered)).toEqual(['closed', 'closed-later', 'live']);
        });
        then('the input is left as it was', () => {
          expect(asIds(records)).toEqual(['live', 'closed', 'closed-later']);
        });
      });
    },
  );
});
