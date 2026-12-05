import { asIsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import { asCloneExchangeIntakeDayFileName } from './asCloneExchangeIntakeDayFileName';

const TEST_CASES = [
  {
    description: 'a turn at midday lands in its own UTC day',
    given: { at: '2026-12-05T14:02:11.204Z' },
    expect: { output: '2026-12-05.jsonl' },
  },
  {
    description: 'a turn one millisecond before midnight stays in its day',
    given: { at: '2026-12-05T23:59:59.999Z' },
    expect: { output: '2026-12-05.jsonl' },
  },
  {
    description: 'a turn at midnight starts the next day',
    given: { at: '2026-12-06T00:00:00.000Z' },
    expect: { output: '2026-12-06.jsonl' },
  },
  {
    description: 'a turn late in the day west of utc lands in the next UTC day',
    given: { at: '2026-12-05T23:30:00-08:00' },
    expect: { output: '2026-12-06.jsonl' },
  },
];

describe('asCloneExchangeIntakeDayFileName', () => {
  TEST_CASES.forEach((thisCase) =>
    given(thisCase.description, () => {
      when('the day file is named', () => {
        then('it is the UTC day of the arrival', () => {
          expect(
            asCloneExchangeIntakeDayFileName({
              at: asIsoTimeStamp(thisCase.given.at),
            }),
          ).toEqual(thisCase.expect.output);
        });
      });
    }),
  );
});
