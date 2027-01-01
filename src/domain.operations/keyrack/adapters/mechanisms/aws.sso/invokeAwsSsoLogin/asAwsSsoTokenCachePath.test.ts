import { given, then, when } from 'test-fns';

import { asAwsSsoTokenCachePath } from './asAwsSsoTokenCachePath';

const TEST_CASES = [
  {
    description: 'a v2 profile, keyed by its sso-session name',
    given: {
      homeDir: '/home/box',
      sessionName: 'acme',
      startUrl: 'https://acme.awsapps.com/start',
    },
    // sha1('acme')
    expected:
      '/home/box/.aws/sso/cache/293abb6b76d7791c0732cc517d38c4b5c734b87f.json',
  },
  {
    description: 'a v1 profile, keyed by its start url',
    given: {
      homeDir: '/home/box',
      sessionName: null,
      startUrl: 'https://acme.awsapps.com/start',
    },
    // sha1('https://acme.awsapps.com/start')
    expected:
      '/home/box/.aws/sso/cache/40169cea58ca6cbf23fb27b2542923fb5f524af0.json',
  },
] as const;

describe('asAwsSsoTokenCachePath', () => {
  TEST_CASES.forEach((thisCase) =>
    given(`[case] ${thisCase.description}`, () => {
      when('[t0] the path is cast', () => {
        then('it names the file the aws cli reads', () => {
          expect(asAwsSsoTokenCachePath(thisCase.given)).toEqual(
            thisCase.expected,
          );
        });
      });
    }),
  );
});
