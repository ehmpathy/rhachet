import { fromSSO } from '@aws-sdk/credential-provider-sso';
import { ConstraintError } from 'helpful-errors';
import {
  genTempDir,
  getError,
  given,
  then,
  useBeforeAll,
  when,
} from 'test-fns';

import { genAwsSsoOidcStub } from '@src/.test/infra/genAwsSsoOidcStub';
import { genAwsSsoPortalStub } from '@src/.test/infra/genAwsSsoPortalStub';
import { setProcessEnvVar } from '@src/.test/infra/setProcessEnvVar';

import { execFile, spawnSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { asAwsSsoTokenCachePath } from './asAwsSsoTokenCachePath';
import { getOneAwsSsoLoginSlot } from './getOneAwsSsoLoginSlot';
import { invokeAwsSsoDeviceLogin } from './invokeAwsSsoDeviceLogin';

const PROFILE = 'acme.dev';
const SESSION = 'acme';
const START_URL = 'https://acme.awsapps.com/start';
const ACCESS_TOKEN = 'stub-access-token-sentinel';

/**
 * .what = run the real aws cli, to export the credentials of the profile
 * .why = the aws cli is a real reader of the token file keyrack writes; it runs async, since a
 *        spawnSync would freeze the event loop that serves the in-process portal stub
 * .note = its env is built from naught, so no host profile, key, or ~/.aws can answer for it
 */
const execAwsExportCredentials = async (input: {
  home: string;
  configFile: string;
  portalEndpoint: string;
  oidcEndpoint: string;
}): Promise<{ status: number; stdout: string; stderr: string }> => {
  try {
    const { stdout, stderr } = await promisify(execFile)(
      'aws',
      [
        'configure',
        'export-credentials',
        '--profile',
        PROFILE,
        '--format',
        'process',
      ],
      {
        env: {
          PATH: process.env['PATH'] ?? '/usr/bin:/bin',
          HOME: input.home,
          AWS_CONFIG_FILE: input.configFile,
          AWS_SHARED_CREDENTIALS_FILE: join(input.home, 'credentials.absent'),
          AWS_ENDPOINT_URL_SSO: input.portalEndpoint,
          AWS_ENDPOINT_URL_SSO_OIDC: input.oidcEndpoint,
          AWS_PAGER: '',
        },
        timeout: 60_000,
      },
    );
    return { status: 0, stdout, stderr };
  } catch (error) {
    // a non-zero exit is an answer this test reads; any other fault is rethrown
    // .note = narrowed by shape, not `instanceof Error`: node builds this error outside jest's realm
    if (typeof error !== 'object' || error === null || !('code' in error))
      throw error;
    const failed = error as {
      code: unknown;
      stdout?: string;
      stderr?: string;
    };
    if (typeof failed.code !== 'number') throw error;
    return {
      status: failed.code,
      stdout: failed.stdout ?? '',
      stderr: failed.stderr ?? '',
    };
  }
};

describe('invokeAwsSsoDeviceLogin, read by the real readers', () => {
  // the real aws cli is the subject here; an absent one fails loud, never skips
  beforeAll(() => {
    const probe = spawnSync('aws', ['--version'], { stdio: 'pipe' });
    if (probe.status !== 0)
      throw new ConstraintError('the real aws cli is required for this test', {
        hint: 'install aws cli v2.22+, per the aws cli user guide',
      });
  });

  given(
    '[case1] [a001] a device-code login that keyrack ran to approval, with no aws cli login',
    () => {
      const envBefore = {
        HOME: process.env['HOME'],
        XDG_RUNTIME_DIR: process.env['XDG_RUNTIME_DIR'],
        AWS_CONFIG_FILE: process.env['AWS_CONFIG_FILE'],
        AWS_ENDPOINT_URL_SSO: process.env['AWS_ENDPOINT_URL_SSO'],
        AWS_ENDPOINT_URL_SSO_OIDC: process.env['AWS_ENDPOINT_URL_SSO_OIDC'],
      };
      const scene = useBeforeAll(async () => {
        const dir = genTempDir({ slug: 'device-login-readers' });
        const configFile = join(dir, 'aws.config');
        writeFileSync(
          configFile,
          [
            `[profile ${PROFILE}]`,
            `sso_session = ${SESSION}`,
            'sso_account_id = 123456789012',
            'sso_role_name = dev',
            'region = us-east-1',
            '',
            `[sso-session ${SESSION}]`,
            `sso_start_url = ${START_URL}`,
            'sso_region = us-east-1',
            'sso_registration_scopes = sso:account:access',
            '',
          ].join('\n'),
        );
        const oidc = await genAwsSsoOidcStub();
        const portal = await genAwsSsoPortalStub({
          bearerExpected: ACCESS_TOKEN,
        });
        setProcessEnvVar({ name: 'HOME', value: dir });
        setProcessEnvVar({ name: 'XDG_RUNTIME_DIR', value: dir });
        setProcessEnvVar({ name: 'AWS_CONFIG_FILE', value: configFile });
        setProcessEnvVar({
          name: 'AWS_ENDPOINT_URL_SSO',
          value: portal.endpoint,
        });
        setProcessEnvVar({
          name: 'AWS_ENDPOINT_URL_SSO_OIDC',
          value: oidc.endpoint,
        });

        // keyrack's own login writes the token file: a live reader who approves at the first ask
        oidc.setTokenAnswers({
          answers: [
            {
              accessToken: ACCESS_TOKEN,
              expiresIn: { hours: 8 },
              refreshToken: null,
            },
          ],
        });
        const spy = jest.spyOn(console, 'log').mockImplementation(() => {});
        const login = await invokeAwsSsoDeviceLogin({
          profileName: PROFILE,
          slot: getOneAwsSsoLoginSlot({ profileName: PROFILE, configFile }),
          isLiveReader: true,
          timeout: { seconds: 30 },
          indent: '   │  ',
        }).finally(() => spy.mockRestore());

        const tokenPath = asAwsSsoTokenCachePath({
          homeDir: dir,
          sessionName: SESSION,
          startUrl: START_URL,
        });
        return { dir, configFile, oidc, portal, login, tokenPath };
      });
      afterAll(async () => {
        Object.entries(envBefore).forEach(([name, value]) =>
          setProcessEnvVar({ name, value }),
        );
        await scene.oidc.close();
        await scene.portal.close();
      });

      then('the login is approved', () => {
        expect(scene.login.status).toEqual('approved');
      });

      when('[t0] the real aws cli exports the credentials', () => {
        const run = useBeforeAll(async () =>
          execAwsExportCredentials({
            home: scene.dir,
            configFile: scene.configFile,
            portalEndpoint: scene.portal.endpoint,
            oidcEndpoint: scene.oidc.endpoint,
          }),
        );

        then('it succeeds with the role credentials of the portal', () => {
          expect(run.stderr).toEqual('');
          expect(run.status).toEqual(0);
          expect(JSON.parse(run.stdout)).toMatchObject({
            AccessKeyId: scene.portal.sentinels.accessKeyId,
          });
        });

        then('the portal saw the token keyrack wrote, as its bearer', () => {
          expect(scene.portal.calls.length).toBeGreaterThan(0);
          expect(scene.portal.calls.at(-1)?.bearer).toEqual(ACCESS_TOKEN);
        });
      });

      when('[t1] the real node sdk reads the profile', () => {
        const creds = useBeforeAll(async () =>
          fromSSO({
            profile: PROFILE,
            configFilepath: scene.configFile,
            filepath: join(scene.dir, 'credentials.absent'),
            ignoreCache: true,
          })(),
        );

        then('it returns the role credentials of the portal', () => {
          expect(creds.accessKeyId).toEqual(scene.portal.sentinels.accessKeyId);
        });

        then('the portal saw the token keyrack wrote, as its bearer', () => {
          expect(scene.portal.calls.at(-1)?.bearer).toEqual(ACCESS_TOKEN);
        });
      });

      when('[t2] the token file is gone', () => {
        const runs = useBeforeAll(async () => {
          rmSync(scene.tokenPath);

          // the aws cli caches the role credentials it got in [t0]; drop that cache, so only the
          // token file could answer
          rmSync(join(scene.dir, '.aws', 'cli', 'cache'), {
            recursive: true,
            force: true,
          });
          const cli = await execAwsExportCredentials({
            home: scene.dir,
            configFile: scene.configFile,
            portalEndpoint: scene.portal.endpoint,
            oidcEndpoint: scene.oidc.endpoint,
          });
          const sdk = await getError(
            fromSSO({
              profile: PROFILE,
              configFilepath: scene.configFile,
              filepath: join(scene.dir, 'credentials.absent'),
              ignoreCache: true,
            })(),
          );
          return { cli, sdk };
        });

        then('the aws cli fails: it read the file, and no other source', () => {
          expect(runs.cli.status).not.toEqual(0);
          expect(runs.cli.stderr).toContain('Error loading SSO Token');
          expect(runs.cli.stdout).not.toContain(
            scene.portal.sentinels.accessKeyId,
          );
        });

        then(
          'the node sdk fails: it read the file, and no other source',
          () => {
            expect(runs.sdk).toBeInstanceOf(Error);
          },
        );
      });
    },
  );
});
