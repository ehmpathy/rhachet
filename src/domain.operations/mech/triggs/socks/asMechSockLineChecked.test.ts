import { asMechSockLineChecked } from './asMechSockLineChecked';
import { asMechSockSentLine } from './asMechSockSentLine';
import { asMechSockWakeSent } from './asMechSockWakeSent';
import { isMechSockTriggMatched } from './isMechSockTriggMatched';

const asLineOf = (bytes: number): string => {
  const [head, tail] = ['{"exid":"a","body":"', '"}'];
  return `${head}${'x'.repeat(bytes - head.length - tail.length)}${tail}`;
};
const PLAIN = { exid: 'a', kind: null, occurredAt: null };

const TEST_CASES = [
  {
    description: 'an exid and a body',
    given: '{"exid":"a","body":{"n":1}}',
    expect: { event: PLAIN, lack: null },
  },
  {
    description: 'a body of null, as a tick has',
    given: '{"exid":"a","kind":"tick","body":null}',
    expect: { event: { ...PLAIN, kind: 'tick' }, lack: null },
  },
  {
    description: 'a moment with a zone of its own',
    given: '{"exid":"a","body":1,"occurredAt":"2026-05-04T07:00:00+02:00"}',
    expect: {
      event: { ...PLAIN, occurredAt: '2026-05-04T05:00:00Z' },
      lack: null,
    },
  },
  { description: 'no json', given: 'hello', expect: 'no-exid' },
  { description: 'json, and no object', given: 'null', expect: 'no-exid' },
  { description: 'no exid', given: '{"body":1}', expect: 'no-exid' },
  { description: 'an empty exid', given: '{"exid":""}', expect: 'no-exid' },
  {
    description: 'an exid that is a number',
    given: '{"exid":7,"body":1}',
    expect: 'no-exid',
  },
  { description: 'no body', given: '{"exid":"a"}', expect: 'no-body' },
  ...['""', '7', 'null', '"2026-05-04"', '"2026-05-04T07:00:00"'].flatMap(
    (at) => [
      {
        description: `a moment that is none, ${at}`,
        given: `{"exid":"a","body":1,"occurredAt":${at}}`,
        expect: 'bad-time',
      },
    ],
  ),
  {
    description: 'as large as may be',
    given: asLineOf(256 * 1024),
    expect: { event: PLAIN, lack: null },
  },
  {
    description: 'one byte more',
    given: asLineOf(256 * 1024 + 1),
    expect: 'too-large',
  },
];

describe('asMechSockLineChecked', () => {
  for (const thisCase of TEST_CASES)
    it(`should read ${thisCase.description}`, () => {
      const read = asMechSockLineChecked({ line: thisCase.given });
      expect(read).toEqual(
        typeof thisCase.expect === 'string'
          ? { event: null, lack: thisCase.expect }
          : thisCase.expect,
      );
    });
});

describe('asMechSockWakeSent', () => {
  it('should read back each line as it was meant', () => {
    const event = { word: 'event', line: '{"exid":"for a room"}' } as const;
    for (const sent of [
      { word: 'ask' } as const,
      { word: 'room', trigg8: '5c1f09aa' } as const,
      { ...event, clone: null },
      { ...event, clone: '0b1c2d3e-0000-4000-8000-000000000001' },
    ])
      expect(
        asMechSockWakeSent({ line: asMechSockSentLine({ sent }) }),
      ).toEqual(sent);
  });
  it('should take whatever else comes for an event', () => {
    expect(asMechSockWakeSent({ line: 'room 5c1f09' })).toEqual({
      word: 'event',
      clone: null,
      line: 'room 5c1f09',
    });
  });
});

describe('isMechSockTriggMatched', () => {
  it('should fit by the filter alone', () => {
    const fits = (kind: string | null, filter: string | null) =>
      isMechSockTriggMatched({ kind, filter });
    expect(fits(null, null)).toEqual(true);
    expect(fits('push', null)).toEqual(true);
    expect(fits(null, 'push')).toEqual(false);
    expect(fits('check_run', '^(push|check_run)$')).toEqual(true);
    expect(fits('check_runs', '^(push|check_run)$')).toEqual(false);
  });
  it('should fit the whole of a kind, never a part of one', () => {
    const fits = (kind: string, filter: string) =>
      isMechSockTriggMatched({ kind, filter });
    expect(fits('review', 'review')).toEqual(true);
    expect(fits('review_comment', 'review')).toEqual(false);
    expect(fits('pull.review', 'review')).toEqual(false);
    expect(fits('check', 'review|check')).toEqual(true);
    expect(fits('check_run', 'review|check')).toEqual(false);
    expect(fits('check_run', 'check.*')).toEqual(true);
  });
});
