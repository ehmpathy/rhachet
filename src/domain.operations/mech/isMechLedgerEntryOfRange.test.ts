import { asIsoTimeStamp } from 'iso-time';

import { MechLedgerEntry } from '@src/domain.objects/MechLedgerEntry';

import { isMechLedgerEntryOfRange } from './isMechLedgerEntryOfRange';

const RANGE = {
  since: asIsoTimeStamp('2026-11-28T01:00:00Z'),
  until: asIsoTimeStamp('2026-11-28T02:00:00Z'),
};

const genEntry = (input: { at: string }): MechLedgerEntry =>
  new MechLedgerEntry({
    mech: 'rhachet.mechanic.lint',
    at: asIsoTimeStamp(input.at),
    event: 'onTool',
    exit: 0,
    cpu: 10,
    wall: 20,
    delegated: false,
    struck: false,
    load1: 0,
    cut: null,
  });

const TEST_CASES = [
  {
    description: 'an entry at the range start is within, ends included',
    given: { at: '2026-11-28T01:00:00Z' },
    expect: true,
  },
  {
    description: 'an entry at the range end is within, ends included',
    given: { at: '2026-11-28T02:00:00Z' },
    expect: true,
  },
  {
    description:
      'an entry with millis at the range end is compared as an instant',
    given: { at: '2026-11-28T02:00:00.000Z' },
    expect: true,
  },
  {
    description: 'an entry one milli past the range end is outside',
    given: { at: '2026-11-28T02:00:00.001Z' },
    expect: false,
  },
  {
    description: 'an entry before the range start is outside',
    given: { at: '2026-11-28T00:59:59Z' },
    expect: false,
  },
];

describe('isMechLedgerEntryOfRange', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(
        isMechLedgerEntryOfRange({
          entry: genEntry({ at: thisCase.given.at }),
          range: RANGE,
        }),
      ).toEqual(thisCase.expect);
    }),
  );
});
