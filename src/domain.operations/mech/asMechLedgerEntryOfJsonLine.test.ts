import { given, then } from 'test-fns';

import { asMechLedgerEntryOfJsonLine } from './asMechLedgerEntryOfJsonLine';

const AT = 1795910400; // 2026-11-29T00:00:00Z

const TEST_CASES = [
  {
    description: 'a plain run, as the dispatcher writes it',
    line: `{"mech":"repo=a.role=b.guard","at":${AT},"event":"PreToolUse","exit":0,"cpu":12,"wall":20,"delegated":0,"struck":0,"load1":1.5}`,
    expect: {
      mech: 'repo=a.role=b.guard',
      at: '2026-11-29T00:00:00Z',
      cpu: 12,
      wall: 20,
      delegated: false,
      load1: 1.5,
      cut: null,
    },
  },
  {
    description: 'a fits skip reads as cut `skipped`',
    line: `{"mech":"k","at":${AT},"event":"PreToolUse","exit":0,"cpu":0,"wall":0,"delegated":0,"struck":0,"load1":2,"skipped":1}`,
    expect: { cut: 'skipped' },
  },
  {
    description: 'a named cut reads as that cut',
    line: `{"mech":"k","at":${AT},"event":"PreToolUse","exit":124,"cpu":5,"wall":3000,"delegated":1,"struck":0,"load1":2,"cut":"timeout"}`,
    expect: { cut: 'timeout', delegated: true },
  },
  {
    description: 'an absent load1 reads as -1, never a zero load',
    line: `{"mech":"k","at":${AT},"event":"Stop","exit":0,"cpu":1,"wall":1}`,
    expect: { load1: -1, cut: null },
  },
];

const TEST_CASES_NO_ENTRY = [
  { description: 'a torn line', line: '{"mech":"k","at":' },
  { description: 'a json array', line: '[1,2]' },
  {
    description: 'an at past the range of a Date, never a RangeError',
    line: '{"mech":"k","at":1e300,"event":"Stop","exit":0,"cpu":1,"wall":1}',
  },
  {
    description: 'an entry with no mech',
    line: `{"at":${AT},"exit":0,"cpu":1,"wall":1}`,
  },
  {
    description: 'an entry with a text cpu',
    line: `{"mech":"k","at":${AT},"exit":0,"cpu":"1","wall":1}`,
  },
];

describe('asMechLedgerEntryOfJsonLine', () => {
  given('[case1] a ledger line that is an entry', () => {
    TEST_CASES.forEach((thisCase) =>
      then(thisCase.description, () => {
        const entry = asMechLedgerEntryOfJsonLine({ line: thisCase.line });
        expect(entry).toMatchObject(thisCase.expect);
      }),
    );
  });

  given('[case2] a ledger line that is no entry', () => {
    TEST_CASES_NO_ENTRY.forEach((thisCase) =>
      then(`${thisCase.description} reads as null, never a throw`, () => {
        expect(asMechLedgerEntryOfJsonLine({ line: thisCase.line })).toBeNull();
      }),
    );
  });
});
