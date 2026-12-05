import { given, then, when } from 'test-fns';

import { genSampleCloneExchangeIntakeRecord } from '@src/.test/assets/genSampleCloneExchangeIntakeRecord';

import { getAllCloneExchangeIntakeRecordsPastCursor } from './getAllCloneExchangeIntakeRecordsPastCursor';

const genEntry = (id: string) =>
  genSampleCloneExchangeIntakeRecord({
    id,
    text: `turn ${id}`,
    transcript: 'e838071c',
    session: 'e838071c',
  });

const [recordA, recordB, recordC] = [
  genEntry('aaa'),
  genEntry('bbb'),
  genEntry('ccc'),
];
const records = [recordA!, recordB!, recordC!];

const TEST_CASES = [
  {
    description: 'a consumer with no cursor reads every kept record',
    given: { cursor: null },
    expect: { records: [recordA, recordB, recordC] },
  },
  {
    description: 'a consumer reads only the records past its cursor',
    given: { cursor: 'aaa' },
    expect: { records: [recordB, recordC] },
  },
  {
    description: 'a consumer at the last record reads naught',
    given: { cursor: 'ccc' },
    expect: { records: [] },
  },
  {
    description: 'a cursor on a pruned record reads every kept record',
    given: { cursor: 'zzz' },
    expect: { records: [recordA, recordB, recordC] },
  },
];

describe('getAllCloneExchangeIntakeRecordsPastCursor', () => {
  given('an intake of three records', () => {
    TEST_CASES.forEach((thisCase) =>
      when(
        `[${thisCase.given.cursor ?? 'no cursor'}] ${thisCase.description}`,
        () => {
          then('the records past the cursor are returned, oldest first', () => {
            const result = getAllCloneExchangeIntakeRecordsPastCursor({
              records,
              cursor: thisCase.given.cursor,
            });
            expect(result).toEqual(thisCase.expect.records);
          });
        },
      ),
    );
  });
});
