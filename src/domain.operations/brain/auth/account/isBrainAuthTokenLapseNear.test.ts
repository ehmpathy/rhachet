import { asIsoTimeStamp } from 'iso-time';
import { given, then } from 'test-fns';

import { isBrainAuthTokenLapseNear } from './isBrainAuthTokenLapseNear';

const NOW = asIsoTimeStamp('2026-11-24T12:00:00.000Z');

const TEST_CASES = [
  {
    description: 'a lapse a year out is far',
    lapsesAt: '2027-11-24T12:00:00.000Z',
    expect: false,
  },
  {
    description: 'a lapse one second past thirty days is far',
    lapsesAt: '2026-12-24T12:00:01.000Z',
    expect: false,
  },
  {
    description: 'a lapse at exactly thirty days is near',
    lapsesAt: '2026-12-24T12:00:00.000Z',
    expect: true,
  },
  {
    description: 'a lapse tomorrow is near',
    lapsesAt: '2026-11-25T12:00:00.000Z',
    expect: true,
  },
  {
    description: 'a lapse already past is near',
    lapsesAt: '2026-11-01T00:00:00.000Z',
    expect: true,
  },
];

describe('isBrainAuthTokenLapseNear', () => {
  given('[case1] a token at each side of the thirty-day bound', () => {
    TEST_CASES.map((thisCase) =>
      then(thisCase.description, () => {
        expect(
          isBrainAuthTokenLapseNear({
            lapsesAt: asIsoTimeStamp(thisCase.lapsesAt),
            now: NOW,
          }),
        ).toEqual(thisCase.expect);
      }),
    );
  });
});
