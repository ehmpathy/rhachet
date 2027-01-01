import { asAwsIniValue } from './asAwsIniValue';

const SECTION = [
  'sso_session = acme',
  'sso_start_url=https://acme.awsapps.com/start?x=1',
  'sso_region =   ',
  'sso_role_name',
].join('\n');

const TEST_CASES = [
  {
    description: 'a key with spaces around its = reads its value',
    given: { section: SECTION, key: 'sso_session' },
    expect: { output: 'acme' },
  },
  {
    description: 'a value that has its own = keeps it whole',
    given: { section: SECTION, key: 'sso_start_url' },
    expect: { output: 'https://acme.awsapps.com/start?x=1' },
  },
  {
    description: 'a blank value is null',
    given: { section: SECTION, key: 'sso_region' },
    expect: { output: null },
  },
  {
    description: 'a key line with no = is null, never its own name',
    given: { section: SECTION, key: 'sso_role_name' },
    expect: { output: null },
  },
  {
    description: 'an absent key is null',
    given: { section: SECTION, key: 'sso_account_id' },
    expect: { output: null },
  },
  {
    description: 'a key that only prefixes another is no match',
    given: { section: SECTION, key: 'sso' },
    expect: { output: null },
  },
];

describe('asAwsIniValue', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asAwsIniValue(thisCase.given)).toEqual(thisCase.expect.output);
    }),
  );
});
