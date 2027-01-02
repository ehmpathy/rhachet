import { getOneTailAfterBin } from './getOneTailAfterBin';

const TEST_CASES = [
  { description: 'the bare name', given: 'rhx tide.log', expect: ['tide.log'] },
  { description: 'by npx', given: 'npx rhx tide.log', expect: ['tide.log'] },
  {
    description: 'by its path in node_modules',
    given: './node_modules/.bin/rhx tide.log --spot reef',
    expect: ['tide.log', '--spot', 'reef'],
  },
  { description: 'the name alone', given: 'rhx', expect: [] },
  { description: 'another program', given: 'node rhx tide.log', expect: null },
  { description: 'npx of another', given: 'npx jest rhx', expect: null },
];

describe('getOneTailAfterBin', () => {
  for (const thisCase of TEST_CASES)
    test(thisCase.description, () => {
      expect(
        getOneTailAfterBin({ words: thisCase.given.split(' '), bin: 'rhx' }),
      ).toEqual(thisCase.expect);
    });
});
