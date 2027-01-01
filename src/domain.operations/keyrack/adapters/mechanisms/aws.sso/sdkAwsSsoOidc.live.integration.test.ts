import { ConstraintError } from 'helpful-errors';
import {
  genTempDir,
  getError,
  given,
  then,
  useBeforeAll,
  when,
} from 'test-fns';

import { setProcessEnvVar } from '@src/.test/infra/setProcessEnvVar';

import { X509Certificate } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { rootCertificates } from 'node:tls';
import { asAwsSsoDeviceRedeemOutcome } from './invokeAwsSsoLogin/asAwsSsoDeviceRedeemOutcome';
import { asAwsSsoOidcStartFault } from './invokeAwsSsoLogin/asAwsSsoOidcStartFault';
import { sdkAwsSsoOidc } from './sdkAwsSsoOidc';

/**
 * .what = proves the sso-oidc sdk against real aws: a client registers, and an unredeemable ask
 *         comes back under the exception name the outcome cast reads
 * .why = the stub suite proves the wire against names the stub was taught; this one proves aws
 *        itself answers with those names, so a drift in aws goes red here rather than in a login
 *
 * .note = the real endpoint is named in each call's context, which outranks any endpoint the env
 *         sets, so no ambient value can steer a call elsewhere; the one env var changed is
 *         `AWS_CA_BUNDLE`, for one ask, and it is put back after
 * .note = the calls are unsigned: they need no aws credential, only the network to us-east-1
 * .note = no sponsor approves aught here, so no token is ever issued and none can leak
 * .note = a device code needs a real org's start url, which no test may read; so the names of an
 *         unapproved, slowed, expired, or declined code are proven by the stub suite alone
 */
describe('sdkAwsSsoOidc, against real aws', () => {
  const REGION = 'us-east-1';
  const AWS = { endpoint: `https://oidc.${REGION}.amazonaws.com` };

  const scene = useBeforeAll(async () => {
    const client = await sdkAwsSsoOidc.setClientRegistration(
      { region: REGION, scopes: ['sso:account:access'] },
      AWS,
    );
    return { client };
  });

  given('[case1] a client registered with real aws', () => {
    when('[t0] the registration is read', () => {
      then('it yields a client id, a secret, and a future expiry', () => {
        expect(scene.client.clientId.length).toBeGreaterThan(0);
        expect(scene.client.clientSecret.length).toBeGreaterThan(0);
        expect(Date.parse(scene.client.registrationExpiresAt)).toBeGreaterThan(
          Date.now(),
        );
      });
    });
  });

  given('[case2] a device authorization for a start url no org owns', () => {
    when('[t0] the authorization is started', () => {
      then(
        'aws refuses the request, which is no unreachable aws, so the start names the url to check',
        async () => {
          const error = await getError(
            sdkAwsSsoOidc.setDeviceAuthorization(
              {
                region: REGION,
                startUrl: 'https://d-0000000000.awsapps.com/start',
                clientId: scene.client.clientId,
                clientSecret: scene.client.clientSecret,
              },
              AWS,
            ),
          );
          expect(error.name).toEqual('InvalidRequestException');
          // the name real aws answers is the one the cast reads as a refused request
          expect(asAwsSsoDeviceRedeemOutcome({ error })).toEqual(
            'request-refused',
          );
        },
      );
    });
  });

  given('[case4] a box whose AWS_CA_BUNDLE has no root that signed aws', () => {
    const bundle = useBeforeAll(async () => {
      // a real public root that never signed aws (aws chains to amazon or starfield roots), so
      // the real handshake meets a real cert this box does not trust
      const root = rootCertificates.find((pem) =>
        new X509Certificate(pem).subject.includes('CN=ISRG Root X1'),
      );
      if (!root)
        throw new ConstraintError(
          'node ships no ISRG Root X1 among its roots',
          {
            hint: 'pick another public root that never signed aws',
          },
        );
      const dir = genTempDir({ slug: 'sso-oidc-live-untrusted' });
      const path = join(dir, 'ca-bundle.pem');
      writeFileSync(path, root);
      return { path };
    });

    when('[t0] a client registration is asked', () => {
      then(
        'the handshake fails on the cert, and it casts as untrusted, never as an unreachable aws',
        async () => {
          const before = process.env.AWS_CA_BUNDLE;
          setProcessEnvVar({ name: 'AWS_CA_BUNDLE', value: bundle.path });
          const error = await getError(
            sdkAwsSsoOidc.setClientRegistration(
              { region: REGION, scopes: ['sso:account:access'] },
              AWS,
            ),
          ).finally(() =>
            setProcessEnvVar({ name: 'AWS_CA_BUNDLE', value: before }),
          );
          expect(error.message).toContain('certificate');
          expect(asAwsSsoDeviceRedeemOutcome({ error })).toEqual('untrusted');
          expect(asAwsSsoOidcStartFault({ error })).toEqual('untrusted');
        },
      );
    });
  });

  given('[case3] a redeem with a device code aws never issued', () => {
    when('[t0] the token is asked for', () => {
      then(
        'aws refuses the grant, which casts as a code aws forgot, so a fresh code follows',
        async () => {
          const error = await getError(
            sdkAwsSsoOidc.getOneToken(
              {
                region: REGION,
                clientId: scene.client.clientId,
                clientSecret: scene.client.clientSecret,
                deviceCode: 'a-device-code-aws-never-issued',
              },
              AWS,
            ),
          );
          expect(error.name).toEqual('InvalidGrantException');
          expect(asAwsSsoDeviceRedeemOutcome({ error })).toEqual('forgotten');
        },
      );
    });
  });
});
