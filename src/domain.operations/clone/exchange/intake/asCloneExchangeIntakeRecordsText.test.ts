import { given, then, when } from 'test-fns';

import { genSampleCloneExchangeIntakeRecord } from '@src/.test/assets/genSampleCloneExchangeIntakeRecord';
import { CloneExchangeIntakeCursor } from '@src/domain.objects/CloneExchangeIntakeCursor';

import { asCloneExchangeIntakeRecordsText } from './asCloneExchangeIntakeRecordsText';

const genCursor = (through: string | null) =>
  new CloneExchangeIntakeCursor({ consumer: 'inbox', through });

describe('asCloneExchangeIntakeRecordsText', () => {
  given('a cursor that has seen no record, and no record past it', () => {
    when('the tree is rendered', () => {
      then('it names no cursor yet, and says caught up', () => {
        const text = asCloneExchangeIntakeRecordsText({
          cursor: genCursor(null),
          records: [],
        });
        expect(text).toContain('cursor = none yet');
        expect(text).toContain('0 records');
        expect(text).toContain('caught up');
      });
    });
  });

  given('one record past the cursor', () => {
    when('the tree is rendered', () => {
      then(
        'the count is singular, and the one record closes the branch',
        () => {
          const text = asCloneExchangeIntakeRecordsText({
            cursor: genCursor('a'),
            records: [genSampleCloneExchangeIntakeRecord({ id: 'b' })],
          });
          expect(text).toContain('cursor = a');
          expect(text).toContain('1 record\n');
          expect(text).toContain('└─ 2026-12-05T14:02:11.204Z · "b"');
        },
      );
    });
  });

  given('two records past the cursor', () => {
    when('the tree is rendered', () => {
      then(
        'the count is plural, and only the last record closes the branch',
        () => {
          const text = asCloneExchangeIntakeRecordsText({
            cursor: genCursor('a'),
            records: [
              genSampleCloneExchangeIntakeRecord({ id: 'b' }),
              genSampleCloneExchangeIntakeRecord({ id: 'c' }),
            ],
          });
          expect(text).toContain('2 records');
          expect(text).toContain('├─ 2026-12-05T14:02:11.204Z · "b"');
          expect(text).toContain('└─ 2026-12-05T14:02:11.204Z · "c"');
        },
      );
    });
  });
});
