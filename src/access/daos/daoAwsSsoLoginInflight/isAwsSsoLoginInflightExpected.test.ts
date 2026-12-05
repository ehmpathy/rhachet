import { asIsoTimeStamp } from 'iso-time';

import { isAwsSsoLoginInflightExpected } from './isAwsSsoLoginInflightExpected';

const startedAt = asIsoTimeStamp('2026-12-04T10:00:00.000Z');
const startedAtOther = asIsoTimeStamp('2026-12-04T10:05:00.000Z');

const TEST_CASES = [
  {
    description: 'the same poller, by pid and start, matches',
    given: {
      found: { pid: 4242, startedAt },
      writtenAtMs: 1,
      expect: { pid: 4242, startedAt },
    },
    expect: true,
  },
  {
    description:
      'a peer poller that reused the pid, with a fresh start, does not match',
    given: {
      found: { pid: 4242, startedAt: startedAtOther },
      writtenAtMs: 1,
      expect: { pid: 4242, startedAt },
    },
    expect: false,
  },
  {
    description: 'a peer poller with another pid does not match',
    given: {
      found: { pid: 5151, startedAt },
      writtenAtMs: 1,
      expect: { pid: 4242, startedAt },
    },
    expect: false,
  },
  {
    description: 'an absent record does not match a record',
    given: { found: null, writtenAtMs: null, expect: { pid: 4242, startedAt } },
    expect: false,
  },
  {
    description: 'a bare claim does not match a record',
    given: {
      found: 'claimed' as const,
      writtenAtMs: 1,
      expect: { pid: 4242, startedAt },
    },
    expect: false,
  },
  {
    description: 'the same bare claim, by write time, matches',
    given: {
      found: 'claimed' as const,
      writtenAtMs: 1000,
      expect: { claimWrittenAtMs: 1000 },
    },
    expect: true,
  },
  {
    description:
      'a fresh bare claim from a peer, written later, does not match',
    given: {
      found: 'claimed' as const,
      writtenAtMs: 2000,
      expect: { claimWrittenAtMs: 1000 },
    },
    expect: false,
  },
  {
    description: 'a record written over the claim does not match the claim',
    given: {
      found: { pid: 4242, startedAt },
      writtenAtMs: 1000,
      expect: { claimWrittenAtMs: 1000 },
    },
    expect: false,
  },
];

describe('isAwsSsoLoginInflightExpected', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      expect(isAwsSsoLoginInflightExpected(thisCase.given)).toEqual(
        thisCase.expect,
      );
    }),
  );
});
