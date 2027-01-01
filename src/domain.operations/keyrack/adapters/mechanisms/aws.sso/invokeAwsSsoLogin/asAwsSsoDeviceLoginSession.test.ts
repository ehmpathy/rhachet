import { given, then, when } from 'test-fns';

import { asAwsSsoDeviceLoginSession } from './asAwsSsoDeviceLoginSession';

const CONFIG_V2 = [
  '[profile acme.test]',
  'sso_session = acme',
  'sso_account_id = 000000000000',
  'sso_role_name = Dev',
  '',
  '[sso-session acme]',
  'sso_start_url = https://acme.awsapps.com/start',
  'sso_region = us-east-1',
  'sso_registration_scopes = sso:account:access',
].join('\n');

const CONFIG_V1 = [
  '[profile legacy]',
  'sso_start_url = https://legacy.awsapps.com/start',
  'sso_region = eu-west-1',
  'sso_account_id = 000000000000',
].join('\n');

const TEST_CASES = [
  {
    description: 'a v2 profile that names its sso-session',
    given: { configContent: CONFIG_V2, profileName: 'acme.test' },
    expected: {
      startUrl: 'https://acme.awsapps.com/start',
      region: 'us-east-1',
      sessionName: 'acme',
    },
  },
  {
    description: 'a v1 profile with its start url inline',
    given: { configContent: CONFIG_V1, profileName: 'legacy' },
    expected: {
      startUrl: 'https://legacy.awsapps.com/start',
      region: 'eu-west-1',
      sessionName: null,
    },
  },
  {
    description: 'a v2 profile whose sso-session the config lacks',
    given: {
      configContent: '[profile orphan]\nsso_session = gone\n',
      profileName: 'orphan',
    },
    expected: null,
  },
  {
    description: 'a profile absent from the config',
    given: { configContent: CONFIG_V2, profileName: 'other' },
    expected: null,
  },
  {
    description: 'a profile that is not an sso profile',
    given: {
      configContent: '[profile plain]\nregion = us-east-1\n',
      profileName: 'plain',
    },
    expected: null,
  },
] as const;

describe('asAwsSsoDeviceLoginSession', () => {
  TEST_CASES.forEach((thisCase) =>
    given(`[case] ${thisCase.description}`, () => {
      when('[t0] the session is read', () => {
        then('it names the start url, the region, and the session', () => {
          expect(asAwsSsoDeviceLoginSession(thisCase.given)).toEqual(
            thisCase.expected,
          );
        });
      });
    }),
  );
});
