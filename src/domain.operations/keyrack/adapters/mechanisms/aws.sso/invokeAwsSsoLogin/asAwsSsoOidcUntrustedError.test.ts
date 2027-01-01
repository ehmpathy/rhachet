import { ConstraintError } from 'helpful-errors';
import { given, then, when } from 'test-fns';

import { asAwsSsoOidcUntrustedError } from './asAwsSsoOidcUntrustedError';

describe('asAwsSsoOidcUntrustedError', () => {
  given(
    '[case1] a tls handshake that failed on a cert the box does not trust',
    () => {
      const cause = Object.assign(
        new Error('self-signed certificate in certificate chain'),
        {
          code: 'SELF_SIGNED_CERT_IN_CHAIN',
        },
      );

      when('[t0] the redeem failed', () => {
        const error = asAwsSsoOidcUntrustedError({
          ask: 'redeem',
          profileName: 'acme.dev',
          region: 'us-east-1',
          error: cause,
        });

        then('it is a constraint the caller cures, with the cause kept', () => {
          expect(error).toBeInstanceOf(ConstraintError);
          expect(error).toHaveProperty('cause', cause);
        });

        then(
          'the hint names the env var and the profile key it replaces, never the proxy',
          () => {
            expect(error.message).toContain('AWS_CA_BUNDLE');
            expect(error.message).toContain('ca_bundle');
            expect(error.message).not.toContain('HTTPS_PROXY');
          },
        );

        then('output matches snapshot', () => {
          expect(error.message).toMatchSnapshot();
        });
      });

      when('[t1] the start failed', () => {
        then('it names the start', () => {
          const error = asAwsSsoOidcUntrustedError({
            ask: 'start',
            profileName: 'acme.dev',
            region: 'us-east-1',
            error: cause,
          });
          expect(error.message).toContain('to start a device login');
        });
      });
    },
  );
});
