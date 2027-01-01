import { asIsoTimeStamp } from 'iso-time';

import { isAwsSsoTokenWrittenSince } from './isAwsSsoTokenWrittenSince';

const SINCE = asIsoTimeStamp('2027-01-01T10:00:00.000Z');

const TEST_CASES = [
  {
    description: 'no token file is no approval',
    given: { writtenAt: null },
    expect: { output: false },
  },
  {
    description:
      'a token older than this run is a prior session, not this approval',
    given: { writtenAt: asIsoTimeStamp('2027-01-01T09:59:59.999Z') },
    expect: { output: false },
  },
  {
    description: 'a token written at the moment this run began is its approval',
    given: { writtenAt: SINCE },
    expect: { output: true },
  },
  {
    description: 'a token written after this run began is its approval',
    given: { writtenAt: asIsoTimeStamp('2027-01-01T10:03:00.000Z') },
    expect: { output: true },
  },
];

describe('isAwsSsoTokenWrittenSince', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(
        isAwsSsoTokenWrittenSince({
          writtenAt: thisCase.given.writtenAt,
          since: SINCE,
        }),
      ).toEqual(thisCase.expect.output);
    }),
  );
});
