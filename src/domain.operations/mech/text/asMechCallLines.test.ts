import { asMechCallLines } from './asMechCallLines';

const HASHED = 'shell://repo=.this/role=any/call=0a1b2c3d';

const TEST_CASES: {
  description: string;
  given: Parameters<typeof asMechCallLines>[0];
  expect: string[];
}[] = [
  {
    description: 'a hook that a hash names',
    given: { skill: HASHED, call: 'rhx roles cost --all' },
    expect: ['its call = rhx roles cost --all'],
  },
  {
    description: 'one of many lines: on one line',
    given: { skill: HASHED, call: '  wax board &&\n  paddle out\n' },
    expect: ['its call = wax board && paddle out'],
  },
  {
    description: 'a command that no one knows any more',
    given: { skill: HASHED, call: null },
    expect: [],
  },
  {
    description: 'a hook whose file is its name',
    given: {
      skill: 'shell://repo=.this/role=any/file=hooks%2Ftide.sh',
      call: 'bash hooks/tide.sh',
    },
    expect: [],
  },
  {
    description: 'a skill',
    given: {
      skill: 'skill://repo=.this/role=any/skill=say.hello',
      call: 'rhx say.hello',
    },
    expect: [],
  },
  {
    description: 'every skill at once',
    given: { skill: null, call: null },
    expect: [],
  },
];

describe('asMechCallLines', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asMechCallLines(thisCase.given)).toEqual(thisCase.expect);
    }),
  );

  test('a command past the ledger’s own length is cut', () => {
    // the ledger has 240 bytes of a call, and the `…` weighs 3 of them
    const lines = asMechCallLines({
      skill: HASHED,
      call: 'wave '.repeat(400),
    });
    expect(lines).toEqual([`its call = ${'wave '.repeat(400).slice(0, 237)}…`]);
  });
});
