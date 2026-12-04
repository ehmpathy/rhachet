import { given, then, when } from 'test-fns';

import { asAwsSsoLoginTarget } from './asAwsSsoLoginTarget';

const CONFIG = [
  '[profile acme.prod]',
  'sso_session = acme',
  'sso_account_id = 111111111111',
  'sso_role_name = Admin',
  '',
  '[profile acme.dev]',
  'sso_session=acme',
  'sso_account_id = 222222222222',
  '',
  '[profile legacy]',
  'sso_start_url = https://legacy.awsapps.com/start',
  'sso_region = us-east-1',
  '',
  '[profile plain]',
  'region = us-east-1',
  '',
  '[profile bare]',
  'sso_session',
  '',
  '[profile acme.prodx]',
  'sso_session = other',
  '',
  '[sso-session acme]',
  'sso_start_url = https://acme.awsapps.com/start',
  'sso_region = us-east-1',
].join('\n');

const TEST_CASES = [
  {
    description: 'a v2 profile keys by its sso-session',
    given: { profileName: 'acme.prod' },
    expected: 'sso-session:acme',
  },
  {
    description: 'a second v2 profile on the same session shares the target',
    given: { profileName: 'acme.dev' },
    expected: 'sso-session:acme',
  },
  {
    description: 'a v1 profile keys by its inline start url',
    given: { profileName: 'legacy' },
    expected: 'sso-start-url:https://legacy.awsapps.com/start',
  },
  {
    description: 'a profile with no sso keys is its own target',
    given: { profileName: 'plain' },
    expected: 'profile:plain',
  },
  {
    description: 'a profile absent from the config is its own target',
    given: { profileName: 'ghost' },
    expected: 'profile:ghost',
  },
  {
    description:
      'a key line with no `=` carries no value, so it is not a session',
    given: { profileName: 'bare' },
    expected: 'profile:bare',
  },
  {
    description: 'a header that only shares a prefix is not the profile',
    given: { profileName: 'acme.prodx' },
    expected: 'sso-session:other',
  },
] as const;

describe('asAwsSsoLoginTarget', () => {
  TEST_CASES.map((thisCase) =>
    given(`[case] ${thisCase.description}`, () => {
      when('[t0] the login target is cast', () => {
        then(`it is ${thisCase.expected}`, () => {
          expect(
            asAwsSsoLoginTarget({
              configContent: CONFIG,
              profileName: thisCase.given.profileName,
            }),
          ).toEqual(thisCase.expected);
        });
      });
    }),
  );

  given('[case] an empty config', () => {
    when('[t0] the login target is cast', () => {
      then('the profile is its own target', () => {
        expect(
          asAwsSsoLoginTarget({ configContent: '', profileName: 'acme.prod' }),
        ).toEqual('profile:acme.prod');
      });
    });
  });
});
