import { asAwsIniSection } from './asAwsIniSection';

const CONFIG = [
  '[profile acme.dev]',
  'sso_session = acme',
  'sso_role_name = dev',
  '',
  '[sso-session acme]',
  'sso_start_url = https://acme.awsapps.com/start',
  'sso_region = us-east-1',
].join('\n');

const TEST_CASES = [
  {
    description: 'a section ends at the next header',
    given: { content: CONFIG, header: '[profile acme.dev]' },
    expect: { output: 'sso_session = acme\nsso_role_name = dev\n' },
  },
  {
    description: 'the last section runs to the end of the file',
    given: { content: CONFIG, header: '[sso-session acme]' },
    expect: {
      output:
        'sso_start_url = https://acme.awsapps.com/start\nsso_region = us-east-1',
    },
  },
  {
    description: 'a header with stray spaces still matches',
    given: {
      content: '  [profile acme.dev]  \nsso_session = acme',
      header: '[profile acme.dev]',
    },
    expect: { output: 'sso_session = acme' },
  },
  {
    description: 'a crlf file reads as an lf one',
    given: {
      content: '[profile acme.dev]\r\nsso_session = acme\r\n[default]',
      header: '[profile acme.dev]',
    },
    expect: { output: 'sso_session = acme' },
  },
  {
    description: 'an absent header is null',
    given: { content: CONFIG, header: '[profile acme.prod]' },
    expect: { output: null },
  },
  {
    description: 'a header that only prefixes another is no match',
    given: { content: CONFIG, header: '[profile acme]' },
    expect: { output: null },
  },
];

describe('asAwsIniSection', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asAwsIniSection(thisCase.given)).toEqual(thisCase.expect.output);
    }),
  );
});
