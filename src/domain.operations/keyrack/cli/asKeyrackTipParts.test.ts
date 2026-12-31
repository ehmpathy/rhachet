import { asKeyrackTipParts } from './asKeyrackTipParts';

const URL_INSTALL = 'https://docs.example.com/cli/install.html';

const TEST_CASES = [
  {
    description:
      'a tip that ends in a url: the url splits off, its colon dropped',
    given: {
      tip: `aws cli not found — fix: install aws cli v2.22+: ${URL_INSTALL}`,
    },
    expect: {
      words: 'aws cli not found — fix: install aws cli v2.22+',
      url: URL_INSTALL,
    },
  },
  {
    description: 'a tip with no url: kept whole',
    given: { tip: 'sso login awaits approval — see above' },
    expect: { words: 'sso login awaits approval — see above', url: null },
  },
  {
    description:
      'a url mid-tip: kept whole, since only a url at the end splits off',
    given: { tip: `see ${URL_INSTALL} then retry` },
    expect: { words: `see ${URL_INSTALL} then retry`, url: null },
  },
];

describe('asKeyrackTipParts', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asKeyrackTipParts(thisCase.given)).toEqual(thisCase.expect);
    }),
  );
});
