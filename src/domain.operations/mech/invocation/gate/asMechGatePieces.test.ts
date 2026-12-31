import { asMechGatePieces } from './asMechGatePieces';

const EMPTY = { verdicts: [], say: '', err: '', rest: '' };

const TEST_CASES = [
  {
    description: 'naught said',
    given: '',
    expect: EMPTY,
  },
  {
    description: 'two words, a line, and the last of a stderr',
    given:
      'verdict 6\nbegan\nverdict 20\ncancelled time.wall\nsay 5\nlate\nerr 3\nugh',
    expect: {
      ...EMPTY,
      verdicts: ['began', 'cancelled time.wall'],
      say: 'late\n',
      err: 'ugh',
    },
  },
  {
    description: 'a stderr that reads like a word of ours stays a stderr',
    given: 'verdict 6\nbegan\nerr 16\nverdict 6\nended\nverdict 6\nended\n',
    expect: {
      ...EMPTY,
      verdicts: ['began', 'ended'],
      err: 'verdict 6\nended\n',
    },
  },
  {
    description: 'a length counts bytes, not letters',
    given: 'err 5\n🐢!verdict 6\nended\n',
    expect: { ...EMPTY, verdicts: ['ended'], err: '🐢!' },
  },
  {
    description: 'a gate that crashed is shown as it is',
    given: 'verdict 6\nbegan\nthread panicked\n',
    expect: { ...EMPTY, verdicts: ['began'], rest: 'thread panicked\n' },
  },
  {
    description: 'a piece that was cut short is no piece',
    given: 'verdict 6\nbegan\nerr 100\nhalf',
    expect: { ...EMPTY, verdicts: ['began'], rest: 'err 100\nhalf' },
  },
];

describe('asMechGatePieces', () => {
  for (const thisCase of TEST_CASES)
    test(thisCase.description, () => {
      const pieces = asMechGatePieces({ stderr: Buffer.from(thisCase.given) });
      expect(pieces).toEqual(thisCase.expect);
    });
});
