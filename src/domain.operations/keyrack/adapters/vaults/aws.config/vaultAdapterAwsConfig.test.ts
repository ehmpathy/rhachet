import { given, then, when } from 'test-fns';

import { genSampleAwsSsoLoginResult } from '@src/.test/assets/genSampleAwsSsoLoginResult';

/**
 * unit tests — mocks child_process for adapter logic
 * real aws calls tested in vaultAdapterAwsConfig.integration.test.ts
 */

// mock child_process.exec before import
jest.mock('node:child_process', () => {
  const originalModule = jest.requireActual('node:child_process');
  const exec = jest.fn((cmd: string, callback: Function) => {
    // default: commands succeed
    callback(null, { stdout: '{}', stderr: '' });
  });

  return {
    ...originalModule,
    exec,
    // the role-creds read runs `aws` by argv; route it through the `exec` mock as one
    // command line, so each case's `cmd.includes(...)` stub answers both forms
    execFile: jest.fn(
      (file: string, args: string[], _options: unknown, callback: Function) =>
        exec([file, ...args].join(' '), callback),
    ),
  };
});

// mock the one sso login op; default: approved
jest.mock(
  '@src/domain.operations/keyrack/adapters/mechanisms/aws.sso/invokeAwsSsoLogin',
  () => ({
    invokeAwsSsoLogin: jest.fn(async () => ({
      status: 'approved',
      exitCode: 0,
      output: '',
    })),
  }),
);

// mock the in-flight record drop, so the unit tier never touches the runtime dir
jest.mock(
  '@src/domain.operations/keyrack/adapters/mechanisms/aws.sso/delAwsSsoLoginInflightIfEnded',
  () => ({
    delAwsSsoLoginInflightIfEnded: jest.fn(),
  }),
);

// mock fs functions for checkProfileExists and clearAwsSsoCacheForDomain
jest.mock('node:fs', () => {
  const originalModule = jest.requireActual('node:fs');
  return {
    ...originalModule,
    existsSync: jest.fn((path: string) => {
      // default: ~/.aws/config exists, sso cache dir exists
      if (path.includes('.aws/config')) return true;
      if (path.includes('.aws/sso/cache')) return true;
      return originalModule.existsSync(path);
    }),
    readFileSync: jest.fn((path: string, enc: string) => {
      // default: return config with acme-prod profile
      if (path.includes('.aws/config')) {
        return `[profile acme-prod]
sso_start_url = https://example.awsapps.com/start
sso_region = us-east-1
sso_account_id = 123456789012
sso_role_name = MyRole
region = us-east-1
`;
      }
      // mock cache file content for clearAwsSsoCacheForDomain
      if (path.includes('.aws/sso/cache') && path.endsWith('.json')) {
        return JSON.stringify({
          startUrl: 'https://example.awsapps.com/start',
          expiresAt: '2026-04-30T23:59:59Z',
        });
      }
      return originalModule.readFileSync(path, enc);
    }),
    readdirSync: jest.fn((path: string) => {
      // mock sso cache directory contents
      if (path.includes('.aws/sso/cache')) {
        return ['cached-token.json'];
      }
      return originalModule.readdirSync(path);
    }),
    unlinkSync: jest.fn(),
    accessSync: jest.fn((path: string, mode?: number) => {
      // an aws cli sits on PATH on every host these cases construct, whether or not the host has one
      if (/[\\/]aws(\.exe)?$/.test(path)) return undefined;
      return originalModule.accessSync(path, mode);
    }),
  };
});

// mock fs/promises for getAwsSsoProfileConfig (used by relock flow)
jest.mock('fs/promises', () => ({
  readFile: jest.fn(async (path: string) => {
    // default: return config with acme-prod profile
    if (path.includes('.aws/config')) {
      return `[profile acme-prod]
sso_start_url = https://example.awsapps.com/start
sso_region = us-east-1
sso_account_id = 123456789012
sso_role_name = MyRole
region = us-east-1
`;
    }
    throw new Error('file not found');
  }),
  writeFile: jest.fn(),
  mkdir: jest.fn(),
}));

// mock getAllAwsSsoCacheEntries for SSO token validation
jest.mock('./getAllAwsSsoCacheEntries', () => ({
  getAllAwsSsoCacheEntries: jest.fn(() => []),
}));

// mock @aws-sdk/credential-provider-sso for SSO validation
const mockFromSSO = jest.fn();
jest.mock('@aws-sdk/credential-provider-sso', () => ({
  fromSSO: jest.fn(() => mockFromSSO),
}));

import { fromSSO } from '@aws-sdk/credential-provider-sso';
import { ConstraintError } from 'helpful-errors';
import { getError } from 'test-fns';

import { delAwsSsoLoginInflightIfEnded } from '@src/domain.operations/keyrack/adapters/mechanisms/aws.sso/delAwsSsoLoginInflightIfEnded';
import { invokeAwsSsoLogin } from '@src/domain.operations/keyrack/adapters/mechanisms/aws.sso/invokeAwsSsoLogin';

import { exec } from 'node:child_process';
import { existsSync, readFileSync, unlinkSync } from 'node:fs';
import { getAllAwsSsoCacheEntries } from './getAllAwsSsoCacheEntries';
import { vaultAdapterAwsConfig } from './vaultAdapterAwsConfig';

// .note = the outer fromSSO factory mock — cast per the extant execMock pattern
//         so tests can assert the init args (e.g. ignoreCache) it was called with
const fromSSOMock = fromSSO as jest.MockedFunction<typeof fromSSO>;

const existsSyncMock = existsSync as jest.MockedFunction<typeof existsSync>;
const readFileSyncMock = readFileSync as jest.MockedFunction<
  typeof readFileSync
>;
const unlinkSyncMock = unlinkSync as jest.MockedFunction<typeof unlinkSync>;
const inflightDelMock = delAwsSsoLoginInflightIfEnded as jest.MockedFunction<
  typeof delAwsSsoLoginInflightIfEnded
>;

const execMock = exec as jest.MockedFunction<typeof exec>;
const loginMock = invokeAwsSsoLogin as jest.MockedFunction<
  typeof invokeAwsSsoLogin
>;

const getAllAwsSsoCacheEntriesMock =
  getAllAwsSsoCacheEntries as jest.MockedFunction<
    typeof getAllAwsSsoCacheEntries
  >;

/**
 * .what = create error with exit code to match child_process.exec behavior
 * .why = exec errors include `code` property for exit code
 */
const genExecError = (
  message: string,
  code: number = 1,
): Error & { code: number } => {
  const error = new Error(message) as Error & { code: number };
  error.code = code;
  return error;
};

describe('vaultAdapterAwsConfig', () => {
  beforeEach(() => {
    execMock.mockClear();
    loginMock.mockClear();
    inflightDelMock.mockClear();
    unlinkSyncMock.mockClear();
    getAllAwsSsoCacheEntriesMock.mockClear();
    mockFromSSO.mockClear();
    fromSSOMock.mockClear();
    // default: no SSO cache entries (non-SSO profiles or empty cache)
    getAllAwsSsoCacheEntriesMock.mockReturnValue([]);
  });

  /**
   * ┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓
   * ┃ CRITICAL CONTRACT: aws.config.get returns PROFILE NAME, not credentials      ┃
   * ┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫
   * ┃                                                                              ┃
   * ┃ .why = user sets `AWS_PROFILE=$(rhx keyrack get --key AWS_PROFILE)`          ┃
   * ┃        AWS SDK loads actual credentials from the profile at runtime          ┃
   * ┃                                                                              ┃
   * ┃ .invariant = key.secret === profile name (e.g., "acme-prod")                 ┃
   * ┃ .invariant = key.secret NEVER contains credentials or JSON                   ┃
   * ┃                                                                              ┃
   * ┃ .note = mech.deliverForGet validates SSO session is active                   ┃
   * ┃ .note = credentials are NOT exposed via keyrack — AWS SDK handles them       ┃
   * ┃                                                                              ┃
   * ┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛
   */
  given('[case0] CONTRACT: get returns profile name as secret', () => {
    beforeEach(() => {
      // mock aws configure export-credentials output
      // this proves credentials are available (session active) but NOT returned
      execMock.mockImplementation((cmd: string, callback: any) => {
        callback(null, {
          stdout: [
            'AWS_ACCESS_KEY_ID=AKIA_FIXTURE_EXAMPLE',
            'AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
            'AWS_SESSION_TOKEN=FwoGZXIvYXdzEBYaDK...',
            'AWS_CREDENTIAL_EXPIRATION=2026-04-14T12:00:00Z',
          ].join('\n'),
          stderr: '',
        });
        return {} as any;
      });
    });

    when('[t0] get is called with profile name', () => {
      then('secret IS the profile name', async () => {
        const result = await vaultAdapterAwsConfig.get({
          slug: 'acme.prod.AWS_PROFILE',
          exid: 'acme-prod',
        });
        expect(result!.key.secret).toEqual('acme-prod');
      });

      then('secret is NOT credentials', async () => {
        const result = await vaultAdapterAwsConfig.get({
          slug: 'acme.prod.AWS_PROFILE',
          exid: 'acme-prod',
        });
        expect(result!.key.secret).not.toContain('AKIA');
        expect(result!.key.secret).not.toContain('AWS_ACCESS_KEY_ID');
      });

      then('secret is NOT JSON', async () => {
        const result = await vaultAdapterAwsConfig.get({
          slug: 'acme.prod.AWS_PROFILE',
          exid: 'acme-prod',
        });
        expect(result!.key.secret).not.toContain('{');
        expect(result!.key.secret).not.toContain('}');
      });

      then('secret can be used directly as AWS_PROFILE env var', async () => {
        const result = await vaultAdapterAwsConfig.get({
          slug: 'acme.prod.AWS_PROFILE',
          exid: 'acme-prod',
        });
        // simulate: AWS_PROFILE=$(rhx keyrack get --key AWS_PROFILE)
        const awsProfile = result!.key.secret;
        expect(awsProfile).toEqual('acme-prod');
        // AWS SDK loads credentials from this profile at runtime
      });
    });
  });

  given('[case1] no exid provided', () => {
    when('[t0] isUnlocked called without exid', () => {
      then('returns true (no profile = unlocked)', async () => {
        const result = await vaultAdapterAwsConfig.isUnlocked();
        expect(result).toBe(true);
      });

      then('does not call aws cli', async () => {
        await vaultAdapterAwsConfig.isUnlocked();
        expect(execMock).not.toHaveBeenCalled();
      });
    });

    when('[t1] get called without exid', () => {
      then('returns null', async () => {
        const result = await vaultAdapterAwsConfig.get({
          slug: 'acme.test.AWS_PROFILE',
        });
        expect(result).toBeNull();
      });
    });

    when('[t2] unlock called without exid', () => {
      then('completes without error', async () => {
        await expect(
          vaultAdapterAwsConfig.unlock({ identity: null }),
        ).resolves.toBeUndefined();
      });

      then('does not call aws cli', async () => {
        await vaultAdapterAwsConfig.unlock({ identity: null });
        expect(execMock).not.toHaveBeenCalled();
        expect(loginMock).not.toHaveBeenCalled();
      });
    });

    when('[t3] relock called without exid', () => {
      then('completes without error', async () => {
        await expect(
          vaultAdapterAwsConfig.relock!({ slug: 'acme.test.AWS_PROFILE' }),
        ).resolves.toBeUndefined();
      });

      then('does not call aws sso logout', async () => {
        await vaultAdapterAwsConfig.relock!({
          slug: 'acme.test.AWS_PROFILE',
        });
        expect(execMock).not.toHaveBeenCalled();
      });
    });
  });

  given('[case2] exid provided', () => {
    when('[t0] get called with exid', () => {
      beforeEach(() => {
        // mock aws configure export-credentials output (mech.deliverForGet calls this)
        execMock.mockImplementation((cmd: string, callback: any) => {
          callback(null, {
            stdout: [
              'AWS_ACCESS_KEY_ID=AKIA_FIXTURE_EXAMPLE',
              'AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
              'AWS_SESSION_TOKEN=FwoGZXIvYXdzEBYaDK...',
              'AWS_CREDENTIAL_EXPIRATION=2026-04-14T12:00:00Z',
            ].join('\n'),
            stderr: '',
          });
          return {} as any;
        });
      });

      /**
       * .what = aws.config.get returns profile name as secret
       * .why = key is a reference to a verified-live profile; AWS SDK loads creds at runtime
       *
       * .note = mech.deliverForGet validates session is active (credentials available)
       * .note = credentials are NOT returned — only the profile name reference
       */
      then('returns KeyrackKeyGrant with profile name as secret', async () => {
        const result = await vaultAdapterAwsConfig.get({
          slug: 'acme.prod.AWS_PROFILE',
          exid: 'acme-prod',
        });
        expect(result).not.toBeNull();
        expect(result!.slug).toEqual('acme.prod.AWS_PROFILE');
        expect(result!.source.vault).toEqual('aws.config');
        expect(result!.source.mech).toEqual('EPHEMERAL_VIA_AWS_SSO');

        // secret is profile name — a reference to a verified-live profile
        expect(result!.key.secret).toEqual('acme-prod');
        expect(result!.key.secret).not.toContain('AKIA'); // must NOT contain access key
        expect(result!.key.secret).not.toContain('{'); // must NOT be JSON

        expect(result!.expiresAt).toEqual('2026-04-14T12:00:00Z');
      });
    });

    when('[t0.5] get called with exid and explicit mech', () => {
      beforeEach(() => {
        // mock aws configure export-credentials output (mech.deliverForGet calls this)
        execMock.mockImplementation((cmd: string, callback: any) => {
          callback(null, {
            stdout: [
              'AWS_ACCESS_KEY_ID=AKIA_FIXTURE_EXAMPLE',
              'AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
              'AWS_SESSION_TOKEN=FwoGZXIvYXdzEBYaDK...',
              'AWS_CREDENTIAL_EXPIRATION=2026-04-14T12:00:00Z',
            ].join('\n'),
            stderr: '',
          });
          return {} as any;
        });
      });

      then('returns KeyrackKeyGrant with mech from input', async () => {
        const result = await vaultAdapterAwsConfig.get({
          slug: 'acme.prod.AWS_PROFILE',
          exid: 'acme-prod',
          mech: 'EPHEMERAL_VIA_AWS_SSO',
        });
        expect(result).not.toBeNull();
        expect(result!.source.mech).toEqual('EPHEMERAL_VIA_AWS_SSO');
      });
    });

    when('[t1] isUnlocked with valid sso session', () => {
      beforeEach(() => {
        // mock fromSSO to succeed (validates with AWS SSO servers)
        // .note = fromSSO is the primary validator — cache cannot be trusted
        mockFromSSO.mockResolvedValue({
          accessKeyId: 'AKIA...',
          secretAccessKey: 'secret',
          sessionToken: 'token',
        });
        // mock export-credentials (STS refresh) and sts get-caller-identity (username)
        execMock.mockImplementation((cmd: string, callback: any) => {
          if (cmd.includes('aws configure export-credentials')) {
            callback(null, {
              stdout: [
                'AWS_ACCESS_KEY_ID=AKIA_FIXTURE_EXAMPLE',
                'AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
                'AWS_SESSION_TOKEN=FwoGZXIvYXdzEBYaDK...',
                'AWS_CREDENTIAL_EXPIRATION=2026-04-14T12:00:00Z',
              ].join('\n'),
              stderr: '',
            });
          } else if (cmd.includes('aws sts get-caller-identity')) {
            callback(null, {
              stdout:
                '{"Account":"123456789012","Arn":"arn:aws:sts::123456789012:assumed-role/MyRole/alice@acme.com"}',
              stderr: '',
            });
          }
          return {} as any;
        });
      });

      then('returns true', async () => {
        const result = await vaultAdapterAwsConfig.isUnlocked({
          exid: 'acme-prod',
          meta: { awsSsoUsername: 'alice@acme.com' },
        });
        expect(result).toBe(true);
      });

      then('validates via SDK then extracts username via sts', async () => {
        await vaultAdapterAwsConfig.isUnlocked({
          exid: 'acme-prod',
          meta: { awsSsoUsername: 'alice@acme.com' },
        });
        // first: validate SSO via SDK (source of truth)
        expect(mockFromSSO).toHaveBeenCalled();
        // second: extract username via sts
        expect(execMock).toHaveBeenCalledWith(
          expect.stringContaining('aws sts get-caller-identity'),
          expect.any(Function),
        );
      });

      then(
        'calls fromSSO with ignoreCache to defeat the stale config cache',
        async () => {
          // .why = the @smithy config loader caches ~/.aws/config contents in a
          //        process-lifetime map; a profile written earlier this same run
          //        would otherwise be invisible to fromSSO → "Profile X not found".
          //        ignoreCache forces a fresh disk read so validation sees ground-truth.
          await vaultAdapterAwsConfig.isUnlocked({
            exid: 'acme-prod',
            meta: { awsSsoUsername: 'alice@acme.com' },
          });
          expect(fromSSOMock).toHaveBeenCalledWith({
            profile: 'acme-prod',
            ignoreCache: true,
          });
        },
      );
    });

    when('[t2] isUnlocked with expired sso session', () => {
      beforeEach(() => {
        // mock fromSSO to fail with CredentialsProviderError (SSO expired or revoked)
        // .note = SDK validates with AWS SSO servers — catches remote revocation
        const credentialsError = new Error(
          'The SSO session associated with this profile has expired',
        );
        credentialsError.name = 'CredentialsProviderError';
        mockFromSSO.mockRejectedValue(credentialsError);
      });

      then('returns false', async () => {
        const result = await vaultAdapterAwsConfig.isUnlocked({
          exid: 'acme-prod',
        });
        expect(result).toBe(false);
      });
    });

    when('[t3] isUnlocked with no cached SSO token', () => {
      beforeEach(() => {
        // mock fromSSO to fail — no cached token
        // .note = SDK validates with AWS SSO servers — no cache means no session
        const credentialsError = new Error(
          'The SSO session token was not found or is invalid',
        );
        credentialsError.name = 'CredentialsProviderError';
        mockFromSSO.mockRejectedValue(credentialsError);
      });

      then('returns false', async () => {
        const result = await vaultAdapterAwsConfig.isUnlocked({
          exid: 'acme-prod',
        });
        expect(result).toBe(false);
      });
    });

    when('[t4] isUnlocked with absent awsSsoUsername in meta', () => {
      beforeEach(() => {
        // session is valid but meta.awsSsoUsername is absent
        mockFromSSO.mockResolvedValue({
          accessKeyId: 'AKIA...',
          secretAccessKey: 'secret',
          sessionToken: 'token',
        });
      });

      then('returns false (needs re-set)', async () => {
        const result = await vaultAdapterAwsConfig.isUnlocked({
          exid: 'acme-prod',
          // meta.awsSsoUsername intentionally absent
        });
        expect(result).toBe(false);
      });

      then('does not call validateSsoSession (short-circuit)', async () => {
        await vaultAdapterAwsConfig.isUnlocked({
          exid: 'acme-prod',
        });
        // should not call SDK since we short-circuit on absent meta
        expect(mockFromSSO).not.toHaveBeenCalled();
      });
    });

    when('[t5] isUnlocked with username mismatch', () => {
      beforeEach(() => {
        // valid session but for different user
        mockFromSSO.mockResolvedValue({
          accessKeyId: 'AKIA...',
          secretAccessKey: 'secret',
          sessionToken: 'token',
        });
        execMock.mockImplementation((cmd: string, callback: any) => {
          if (cmd.includes('aws configure export-credentials')) {
            callback(null, {
              stdout: [
                'AWS_ACCESS_KEY_ID=AKIA_FIXTURE_EXAMPLE',
                'AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
                'AWS_SESSION_TOKEN=FwoGZXIvYXdzEBYaDK...',
                'AWS_CREDENTIAL_EXPIRATION=2026-04-14T12:00:00Z',
              ].join('\n'),
              stderr: '',
            });
          } else if (cmd.includes('aws sts get-caller-identity')) {
            // returns bob but we expect alice
            callback(null, {
              stdout:
                '{"Account":"123456789012","Arn":"arn:aws:sts::123456789012:assumed-role/MyRole/bob@acme.com"}',
              stderr: '',
            });
          }
          return {} as any;
        });
      });

      then('returns false (wrong user)', async () => {
        const result = await vaultAdapterAwsConfig.isUnlocked({
          exid: 'acme-prod',
          meta: { awsSsoUsername: 'alice@acme.com' }, // expects alice
        });
        expect(result).toBe(false);
      });
    });
  });

  given('[case3] unlock flow with exid', () => {
    when('[t0] unlock called with valid session', () => {
      beforeEach(() => {
        // mock fromSSO to succeed (validates with AWS SSO servers)
        // .note = fromSSO is the primary validator — cache cannot be trusted
        mockFromSSO.mockResolvedValue({
          accessKeyId: 'AKIA...',
          secretAccessKey: 'secret',
          sessionToken: 'token',
        });
        // mock export-credentials (STS refresh) and sts get-caller-identity (username)
        execMock.mockImplementation((cmd: string, callback: any) => {
          if (cmd.includes('aws configure export-credentials')) {
            callback(null, {
              stdout: [
                'AWS_ACCESS_KEY_ID=AKIA_FIXTURE_EXAMPLE',
                'AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
                'AWS_SESSION_TOKEN=FwoGZXIvYXdzEBYaDK...',
                'AWS_CREDENTIAL_EXPIRATION=2026-04-14T12:00:00Z',
              ].join('\n'),
              stderr: '',
            });
          } else if (cmd.includes('aws sts get-caller-identity')) {
            callback(null, {
              stdout:
                '{"Account":"123456789012","Arn":"arn:aws:sts::123456789012:assumed-role/MyRole/alice@acme.com"}',
              stderr: '',
            });
          }
          return {} as any;
        });
      });

      then('does not trigger aws sso login', async () => {
        await vaultAdapterAwsConfig.unlock({
          identity: null,
          exid: 'acme-prod',
          meta: { awsSsoUsername: 'alice@acme.com' },
        });
        expect(loginMock).not.toHaveBeenCalled();
      });

      then(
        'drops any record a prior detached login left, once its poller ended',
        async () => {
          await vaultAdapterAwsConfig.unlock({
            identity: null,
            exid: 'acme-prod',
            meta: { awsSsoUsername: 'alice@acme.com' },
          });
          expect(inflightDelMock).toHaveBeenCalledWith({
            profileName: 'acme-prod',
            configFile: null,
          });
        },
      );

      then('outputs valid session reuse message (snapshot)', async () => {
        const consoleLogs: string[] = [];
        const originalLog = console.log;
        console.log = (...args: unknown[]) => consoleLogs.push(args.join(' '));

        try {
          await vaultAdapterAwsConfig.unlock({
            identity: null,
            exid: 'acme-prod',
            meta: { awsSsoUsername: 'alice@acme.com' },
            silent: false,
          });
        } finally {
          console.log = originalLog;
        }

        // snapshot the adapter output directly — it emits its own root header
        const output = consoleLogs.join('\n');
        expect(output).toContain('with sso prior?');
        expect(output).toContain('access confirmed');
        expect(output).toContain('will reuse');
        expect(output).toMatchSnapshot();
      });
    });

    when('[t1] unlock called with expired session', () => {
      beforeEach(() => {
        // track login state — after login succeeds, SSO validation should pass
        let loginCompleted = false;

        // mock fromSSO: reject before login, resolve after login
        // .note = SDK validates with AWS SSO servers — triggers login when expired
        const credentialsError = new Error(
          'The SSO session associated with this profile has expired',
        );
        credentialsError.name = 'CredentialsProviderError';
        mockFromSSO.mockImplementation(() => {
          if (loginCompleted) {
            return Promise.resolve({
              accessKeyId: 'AKIA...',
              secretAccessKey: 'secret',
              sessionToken: 'token',
            });
          }
          return Promise.reject(credentialsError);
        });

        // mock SSO cache with access token (for previewAwsSsoCacheForDomain)
        getAllAwsSsoCacheEntriesMock.mockReturnValue([
          {
            file: 'cached-token.json',
            filePath: '/home/test/.aws/sso/cache/cached-token.json',
            startUrl: 'https://example.awsapps.com/start',
            accessToken: 'expired-access-token',
            region: 'us-east-1',
            expiresAt: '2026-04-30T23:59:59Z',
          },
        ]);

        // mock export-credentials for post-login STS refresh
        const futureExpiration = new Date(
          Date.now() + 30 * 60 * 1000,
        ).toISOString();
        execMock.mockImplementation((cmd: string, callback: any) => {
          if (cmd.includes('aws configure export-credentials')) {
            // called AFTER sso login to force STS refresh
            callback(null, {
              stdout: `AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=secret
AWS_SESSION_TOKEN=token
AWS_CREDENTIAL_EXPIRATION=${futureExpiration}`,
              stderr: '',
            });
          } else if (cmd.includes('aws sts get-caller-identity')) {
            callback(null, {
              stdout:
                '{"Account":"123456789012","Arn":"arn:aws:sts::123456789012:assumed-role/MyRole/alice@acme.com"}',
              stderr: '',
            });
          }
          return {} as any;
        });

        loginMock.mockImplementation(async () => {
          loginCompleted = true; // mark login complete before it returns
          return genSampleAwsSsoLoginResult({ status: 'approved' });
        });
      });

      then(
        'triggers the sso login for the profile, and waits while a reader is live',
        async () => {
          await vaultAdapterAwsConfig.unlock({
            identity: null,
            exid: 'acme-prod',
            meta: { awsSsoUsername: 'alice@acme.com' },
          });

          expect(loginMock).toHaveBeenCalledTimes(1);
          expect(loginMock).toHaveBeenCalledWith(
            { profileName: 'acme-prod', configFile: null },
            expect.objectContaining({ wait: 'when-reader' }),
          );
        },
      );

      then(
        'does not clear cache (only username mismatch triggers clear)',
        async () => {
          await vaultAdapterAwsConfig.unlock({
            identity: null,
            exid: 'acme-prod',
            meta: { awsSsoUsername: 'alice@acme.com' },
            silent: true,
          });

          // expired session → no cache clear needed (just re-login)
          // cache clear only happens on username MISMATCH (valid session, wrong user)
          expect(unlinkSyncMock).not.toHaveBeenCalled();
        },
      );

      then(
        'outputs expired session with conflicted cache message (snapshot)',
        async () => {
          const consoleLogs: string[] = [];
          const originalLog = console.log;
          console.log = (...args: unknown[]) =>
            consoleLogs.push(args.join(' '));

          try {
            await vaultAdapterAwsConfig.unlock({
              identity: null,
              exid: 'acme-prod',
              meta: { awsSsoUsername: 'alice@acme.com' },
              silent: false,
            });
          } finally {
            console.log = originalLog;
          }

          // snapshot the adapter output directly — it emits its own root header
          const output = consoleLogs.join('\n');
          expect(output).toContain('with sso prior?');
          expect(output).toContain('clear, no prior session');
          expect(output).toMatchSnapshot();
        },
      );
    });

    when('[t1.5] unlock called with expired session and no prior cache', () => {
      beforeEach(() => {
        // track login state — after login succeeds, SSO validation should pass
        let loginCompleted = false;

        // mock fromSSO: reject before login, resolve after login
        const credentialsError = new Error(
          'The SSO session associated with this profile has expired',
        );
        credentialsError.name = 'CredentialsProviderError';
        mockFromSSO.mockImplementation(() => {
          if (loginCompleted) {
            return Promise.resolve({
              accessKeyId: 'AKIA...',
              secretAccessKey: 'secret',
              sessionToken: 'token',
            });
          }
          return Promise.reject(credentialsError);
        });

        // no SSO cache entries (empty cache)
        getAllAwsSsoCacheEntriesMock.mockReturnValue([]);

        // mock export-credentials for post-login STS refresh
        const futureExpiration = new Date(
          Date.now() + 30 * 60 * 1000,
        ).toISOString();
        execMock.mockImplementation((cmd: string, callback: any) => {
          if (cmd.includes('aws configure export-credentials')) {
            callback(null, {
              stdout: `AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=secret
AWS_SESSION_TOKEN=token
AWS_CREDENTIAL_EXPIRATION=${futureExpiration}`,
              stderr: '',
            });
          } else if (cmd.includes('aws sts get-caller-identity')) {
            callback(null, {
              stdout:
                '{"Account":"123456789012","Arn":"arn:aws:sts::123456789012:assumed-role/MyRole/alice@acme.com"}',
              stderr: '',
            });
          }
          return {} as any;
        });

        loginMock.mockImplementation(async () => {
          loginCompleted = true; // mark login complete before it returns
          return genSampleAwsSsoLoginResult({ status: 'approved' });
        });
      });

      then('outputs no prior session message (snapshot)', async () => {
        const consoleLogs: string[] = [];
        const originalLog = console.log;
        console.log = (...args: unknown[]) => consoleLogs.push(args.join(' '));

        try {
          await vaultAdapterAwsConfig.unlock({
            identity: null,
            exid: 'acme-prod',
            meta: { awsSsoUsername: 'alice@acme.com' },
            silent: false,
          });
        } finally {
          console.log = originalLog;
        }

        // snapshot the adapter output directly — it emits its own root header
        const output = consoleLogs.join('\n');
        expect(output).toContain('with sso prior?');
        expect(output).toContain('clear, no prior session');
        expect(output).toMatchSnapshot();
      });
    });

    when('[t2] unlock called but aws sso login fails', () => {
      beforeEach(() => {
        // mock fromSSO to fail (triggers login)
        const credentialsError = new Error(
          'The SSO session associated with this profile has expired',
        );
        credentialsError.name = 'CredentialsProviderError';
        mockFromSSO.mockRejectedValue(credentialsError);

        loginMock.mockImplementation(async () =>
          genSampleAwsSsoLoginResult({ status: 'failed' }),
        );
      });

      then('throws error', async () => {
        await expect(
          vaultAdapterAwsConfig.unlock({
            identity: null,
            exid: 'acme-prod',
            meta: { awsSsoUsername: 'alice@acme.com' },
          }),
        ).rejects.toThrow('aws sso login failed');
      });
    });

    when(
      '[t2.1] unlock called with no live reader (the login detaches)',
      () => {
        beforeEach(() => {
          // mock fromSSO to fail (triggers login)
          const credentialsError = new Error(
            'The SSO session associated with this profile has expired',
          );
          credentialsError.name = 'CredentialsProviderError';
          mockFromSSO.mockRejectedValue(credentialsError);

          // the op rendered the code, left the poller alive, and returned
          loginMock.mockResolvedValue(
            genSampleAwsSsoLoginResult({ status: 'detached' }),
          );
        });

        then('exits 2 with the exact re-run as its hint', async () => {
          const error = await getError(
            vaultAdapterAwsConfig.unlock({
              identity: null,
              exid: 'acme-prod',
              meta: { awsSsoUsername: 'alice@acme.com' },
              slug: 'acme.prod.AWS_PROFILE',
              owner: 'ehmpath',
            }),
          );
          expect(error).toBeInstanceOf(ConstraintError);
          expect(error.message).toContain('sso login awaits approval');
          expect(error.message).toContain(
            'once approved, run: rhx keyrack unlock --owner ehmpath --env prod --key AWS_PROFILE',
          );
        });

        then('asks the login op to wait only for a live reader', async () => {
          await getError(
            vaultAdapterAwsConfig.unlock({
              identity: null,
              exid: 'acme-prod',
              meta: { awsSsoUsername: 'alice@acme.com' },
            }),
          );
          expect(loginMock).toHaveBeenCalledWith(
            { profileName: 'acme-prod', configFile: null },
            expect.objectContaining({ wait: 'when-reader' }),
          );
        });

        then('the tree closes with the next step (snapshot)', async () => {
          const consoleLogs: string[] = [];
          const originalLog = console.log;
          console.log = (...args: unknown[]) =>
            consoleLogs.push(args.join(' '));
          try {
            await getError(
              vaultAdapterAwsConfig.unlock({
                identity: null,
                exid: 'acme-prod',
                meta: { awsSsoUsername: 'alice@acme.com' },
                slug: 'acme.prod.AWS_PROFILE',
                owner: 'ehmpath',
              }),
            );
          } finally {
            console.log = originalLog;
          }
          const output = consoleLogs.join('\n');
          expect(output).toContain(
            'next: once approved, run `rhx keyrack unlock --owner ehmpath --env prod --key AWS_PROFILE` again',
          );
          expect(output).toMatchSnapshot();
        });
      },
    );

    when('[t2.2] unlock called and the code is never approved', () => {
      beforeEach(() => {
        // mock fromSSO to fail (triggers login)
        const credentialsError = new Error(
          'The SSO session associated with this profile has expired',
        );
        credentialsError.name = 'CredentialsProviderError';
        mockFromSSO.mockRejectedValue(credentialsError);

        // the live-path bound passed with no approval
        loginMock.mockResolvedValue(
          genSampleAwsSsoLoginResult({ status: 'timedout' }),
        );
      });

      then('throws the timeout error, which names the re-run', async () => {
        const stderrOriginal = console.error;
        console.error = () => undefined;
        try {
          const error = await getError(
            vaultAdapterAwsConfig.unlock({
              identity: null,
              exid: 'acme-prod',
              meta: { awsSsoUsername: 'alice@acme.com' },
              slug: 'acme.prod.AWS_PROFILE',
              owner: 'ehmpath',
            }),
          );
          expect(error).toBeInstanceOf(ConstraintError);
          expect(error.message).toContain('aws sso login timed out');
          expect(error.message).toContain(
            'run: rhx keyrack unlock --owner ehmpath --env prod --key AWS_PROFILE',
          );
        } finally {
          console.error = stderrOriginal;
        }
      });
    });

    when(
      '[t2.3] unlock called with a caller re-run, and the device code it printed is never approved',
      () => {
        beforeEach(() => {
          const credentialsError = new Error(
            'The SSO session associated with this profile has expired',
          );
          credentialsError.name = 'CredentialsProviderError';
          mockFromSSO.mockRejectedValue(credentialsError);

          // the bound passed after the cli printed its device code
          loginMock.mockResolvedValue(
            genSampleAwsSsoLoginResult({
              status: 'timedout',
              output: [
                'Browser will not be automatically opened.',
                'Please visit the following URL:',
                '',
                'https://device.sso.us-east-1.amazonaws.com/',
                '',
                'Then enter the code:',
                '',
                'WXYZ-ABCD',
                '',
              ].join('\n'),
            }),
          );
        });

        then(
          'the timeout tree names the unapproved code and the caller re-run',
          async () => {
            const stderrOriginal = console.error;
            const logOriginal = console.log;
            const stderrLines: string[] = [];
            console.error = (...args: unknown[]) =>
              stderrLines.push(args.join(' '));
            console.log = () => undefined;
            try {
              const error = await getError(
                vaultAdapterAwsConfig.unlock({
                  identity: null,
                  exid: 'acme-prod',
                  meta: { awsSsoUsername: 'alice@acme.com' },
                  slug: 'acme.prod.AWS_PROFILE',
                  owner: 'ehmpath',
                  rerun:
                    'rhx keyrack get --key AWS_PROFILE --env prod --unlock --value',
                }),
              );
              expect(error).toBeInstanceOf(ConstraintError);
              expect(error.message).toContain('WXYZ-ABCD');
              expect(error.message).toContain(
                'rhx keyrack get --key AWS_PROFILE --env prod --unlock --value',
              );
              const tree = stderrLines.join('\n');
              expect(tree).toContain(
                'no one approved device code WXYZ-ABCD in time; it has expired',
              );
              expect(tree).toContain(
                'fix: rhx keyrack get --key AWS_PROFILE --env prod --unlock --value, then approve the fresh code',
              );
              expect(tree).toMatchSnapshot();
            } finally {
              console.error = stderrOriginal;
              console.log = logOriginal;
            }
          },
        );
      },
    );

    when('[t3] unlock called with absent awsSsoUsername in meta', () => {
      then('throws ConstraintError (needs re-set)', async () => {
        await expect(
          vaultAdapterAwsConfig.unlock({
            identity: null,
            exid: 'acme-prod',
            // meta.awsSsoUsername intentionally absent
          }),
        ).rejects.toThrow('key lacks awsSsoUsername metadata; re-set the key');
      });

      then('error includes hint for re-set (snapshot)', async () => {
        const consoleLogs: string[] = [];
        const originalLog = console.log;
        console.log = (...args: unknown[]) => consoleLogs.push(args.join(' '));

        try {
          await vaultAdapterAwsConfig.unlock({
            identity: null,
            exid: 'acme-prod',
            silent: false,
            // meta.awsSsoUsername intentionally absent
          });
        } catch {
          // error expected
        } finally {
          console.log = originalLog;
        }

        // snapshot the adapter output directly — it emits its own root header
        const output = consoleLogs.join('\n');
        expect(output).toContain('with sso prior?');
        expect(output).toContain('re-set required');
        expect(output).toMatchSnapshot();
      });
    });

    when(
      '[t4] unlock called with username mismatch (valid session, wrong user)',
      () => {
        beforeEach(() => {
          // track login state — after login, identity switches from bob to alice
          let loginCompleted = false;

          // valid session but for different user
          mockFromSSO.mockResolvedValue({
            accessKeyId: 'AKIA...',
            secretAccessKey: 'secret',
            sessionToken: 'token',
          });

          // returns bob before login, alice after login
          execMock.mockImplementation((cmd: string, callback: any) => {
            if (cmd.includes('aws configure export-credentials')) {
              callback(null, {
                stdout: [
                  'AWS_ACCESS_KEY_ID=AKIA_FIXTURE_EXAMPLE',
                  'AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
                  'AWS_SESSION_TOKEN=FwoGZXIvYXdzEBYaDK...',
                  'AWS_CREDENTIAL_EXPIRATION=2026-04-14T12:00:00Z',
                ].join('\n'),
                stderr: '',
              });
            } else if (cmd.includes('aws sts get-caller-identity')) {
              const username = loginCompleted
                ? 'alice@acme.com'
                : 'bob@acme.com';
              callback(null, {
                stdout: `{"Account":"123456789012","Arn":"arn:aws:sts::123456789012:assumed-role/MyRole/${username}"}`,
                stderr: '',
              });
            }
            return {} as any;
          });

          // mock cache for clear operation
          getAllAwsSsoCacheEntriesMock.mockReturnValue([
            {
              file: 'cached-token.json',
              filePath: '/home/test/.aws/sso/cache/cached-token.json',
              startUrl: 'https://example.awsapps.com/start',
              accessToken: 'valid-access-token',
              region: 'us-east-1',
              expiresAt: '2026-04-30T23:59:59Z',
            },
          ]);

          // mock sso login to succeed after clear
          loginMock.mockImplementation(async () => {
            loginCompleted = true; // mark login complete before it returns
            return genSampleAwsSsoLoginResult({ status: 'approved' });
          });
        });

        then('clears cached session and triggers re-auth', async () => {
          await vaultAdapterAwsConfig.unlock({
            identity: null,
            exid: 'acme-prod',
            meta: { awsSsoUsername: 'alice@acme.com' }, // expects alice, but session is bob
            silent: true,
          });

          // should clear cache (wrong user)
          expect(unlinkSyncMock).toHaveBeenCalled();
          // should trigger fresh sso login
          expect(loginMock).toHaveBeenCalledTimes(1);
        });

        then('outputs mismatch message with expected vs observed', async () => {
          const consoleLogs: string[] = [];
          const originalLog = console.log;
          console.log = (...args: unknown[]) =>
            consoleLogs.push(args.join(' '));

          try {
            await vaultAdapterAwsConfig.unlock({
              identity: null,
              exid: 'acme-prod',
              meta: { awsSsoUsername: 'alice@acme.com' },
              silent: false, // enable output
            });
          } finally {
            console.log = originalLog;
          }

          // verify mismatch output includes expected/observed usernames
          // snapshot the adapter output directly — it emits its own root header
          const output = consoleLogs.join('\n');
          expect(output).toContain('with sso prior?');
          expect(output).toContain('expected: alice@acme.com');
          expect(output).toContain('observed: bob@acme.com');
          expect(output).toContain('cleared, re-auth triggered');
          expect(output).toMatchSnapshot();
        });
      },
    );
  });

  given('[case3b] cross-username recovery via confirmSsoSessionForUser', () => {
    /**
     * .what = the post-login recovery loop (mode 1 + mode 2)
     * .why = the wish requires auto-recovery when the browser auths as the
     *        wrong user; one logout+retry loop handles the common case
     *
     * mode 1 = session invalid after login (wrong user authed, lacks access)
     * mode 2 = session valid but username mismatch
     */

    /**
     * .what = build an exec mock whose sts username follows a sequence of values
     * .why = the recovery loop calls validateSsoSession multiple times; each
     *        call must yield the next identity in sequence to model login retries
     */
    const genExecMockWithUsernameSequence = (usernames: string[]) => {
      let callIndex = 0;
      return (cmd: string, callback: any) => {
        if (cmd.includes('aws configure export-credentials')) {
          callback(null, {
            stdout: [
              'AWS_ACCESS_KEY_ID=AKIA_FIXTURE_EXAMPLE',
              'AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
              'AWS_SESSION_TOKEN=FwoGZXIvYXdzEBYaDK...',
              'AWS_CREDENTIAL_EXPIRATION=2026-04-14T12:00:00Z',
            ].join('\n'),
            stderr: '',
          });
        } else if (cmd.includes('aws sts get-caller-identity')) {
          const username =
            usernames[Math.min(callIndex, usernames.length - 1)]!;
          callIndex += 1;
          callback(null, {
            stdout: `{"Account":"123456789012","Arn":"arn:aws:sts::123456789012:assumed-role/MyRole/${username}"}`,
            stderr: '',
          });
        }
        return {} as any;
      };
    };

    when('[t0] mode 2: wrong user, retry recovers to correct user', () => {
      beforeEach(() => {
        // session valid throughout; identity flips wrong then correct after retry
        mockFromSSO.mockResolvedValue({
          accessKeyId: 'AKIA...',
          secretAccessKey: 'secret',
          sessionToken: 'token',
        });
        // initial=bob, post-login=bob (still wrong), post-retry=alice
        execMock.mockImplementation(
          genExecMockWithUsernameSequence([
            'bob@acme.com',
            'bob@acme.com',
            'alice@acme.com',
          ]),
        );
        getAllAwsSsoCacheEntriesMock.mockReturnValue([
          {
            file: 'cached-token.json',
            filePath: '/home/test/.aws/sso/cache/cached-token.json',
            startUrl: 'https://example.awsapps.com/start',
            accessToken: 'valid-access-token',
            region: 'us-east-1',
            expiresAt: '2026-04-30T23:59:59Z',
          },
        ]);
        loginMock.mockImplementation(async () =>
          genSampleAwsSsoLoginResult({ status: 'approved' }),
        );
      });

      then('completes without error after retry', async () => {
        await expect(
          vaultAdapterAwsConfig.unlock({
            identity: null,
            exid: 'acme-prod',
            meta: { awsSsoUsername: 'alice@acme.com' },
            silent: true,
          }),
        ).resolves.toBeUndefined();
      });

      then('triggers a second sso login for the retry', async () => {
        await vaultAdapterAwsConfig.unlock({
          identity: null,
          exid: 'acme-prod',
          meta: { awsSsoUsername: 'alice@acme.com' },
          silent: true,
        });
        // login 1 = initial re-auth, login 2 = recovery retry
        expect(loginMock).toHaveBeenCalledTimes(2);
      });

      then('outputs the wrong-user recovery message (snapshot)', async () => {
        const consoleLogs: string[] = [];
        const originalLog = console.log;
        console.log = (...args: unknown[]) => consoleLogs.push(args.join(' '));
        try {
          await vaultAdapterAwsConfig.unlock({
            identity: null,
            exid: 'acme-prod',
            meta: { awsSsoUsername: 'alice@acme.com' },
            silent: false,
          });
        } finally {
          console.log = originalLog;
        }
        const output = consoleLogs.join('\n');
        expect(output).toContain('wrong user, logout sso session');
        expect(output).toContain('logged out, retry login');
        expect(output).toMatchSnapshot();
      });
    });

    when('[t1] mode 1: invalid session after login, retry recovers', () => {
      beforeEach(() => {
        // fromSSO: invalid until the recovery login completes
        let loginCount = 0;
        const credentialsError = new Error(
          'The SSO session associated with this profile has expired',
        );
        credentialsError.name = 'CredentialsProviderError';
        mockFromSSO.mockImplementation(() => {
          // valid only after the second login (the recovery retry)
          if (loginCount >= 2)
            return Promise.resolve({
              accessKeyId: 'AKIA...',
              secretAccessKey: 'secret',
              sessionToken: 'token',
            });
          return Promise.reject(credentialsError);
        });
        // once valid, sts yields the correct user
        execMock.mockImplementation(
          genExecMockWithUsernameSequence(['alice@acme.com']),
        );
        getAllAwsSsoCacheEntriesMock.mockReturnValue([
          {
            file: 'cached-token.json',
            filePath: '/home/test/.aws/sso/cache/cached-token.json',
            startUrl: 'https://example.awsapps.com/start',
            accessToken: 'token',
            region: 'us-east-1',
            expiresAt: '2026-04-30T23:59:59Z',
          },
        ]);
        loginMock.mockImplementation(async () => {
          loginCount += 1;
          return genSampleAwsSsoLoginResult({ status: 'approved' });
        });
      });

      then('recovers and completes without error', async () => {
        await expect(
          vaultAdapterAwsConfig.unlock({
            identity: null,
            exid: 'acme-prod',
            meta: { awsSsoUsername: 'alice@acme.com' },
            silent: true,
          }),
        ).resolves.toBeUndefined();
      });

      then(
        'outputs the invalid-session recovery message (snapshot)',
        async () => {
          const consoleLogs: string[] = [];
          const originalLog = console.log;
          console.log = (...args: unknown[]) =>
            consoleLogs.push(args.join(' '));
          try {
            await vaultAdapterAwsConfig.unlock({
              identity: null,
              exid: 'acme-prod',
              meta: { awsSsoUsername: 'alice@acme.com' },
              silent: false,
            });
          } finally {
            console.log = originalLog;
          }
          const output = consoleLogs.join('\n');
          expect(output).toContain('session invalid, logout sso session');
          expect(output).toContain('logged out, retry login');
          expect(output).toMatchSnapshot();
        },
      );
    });

    when('[t2] retry exhausted: still wrong user after retry', () => {
      beforeEach(() => {
        // session valid throughout, but identity is wrong on every check
        mockFromSSO.mockResolvedValue({
          accessKeyId: 'AKIA...',
          secretAccessKey: 'secret',
          sessionToken: 'token',
        });
        execMock.mockImplementation(
          genExecMockWithUsernameSequence(['bob@acme.com']),
        );
        getAllAwsSsoCacheEntriesMock.mockReturnValue([
          {
            file: 'cached-token.json',
            filePath: '/home/test/.aws/sso/cache/cached-token.json',
            startUrl: 'https://example.awsapps.com/start',
            accessToken: 'valid-access-token',
            region: 'us-east-1',
            expiresAt: '2026-04-30T23:59:59Z',
          },
        ]);
        loginMock.mockImplementation(async () =>
          genSampleAwsSsoLoginResult({ status: 'approved' }),
        );
      });

      then('throws username mismatch persists error', async () => {
        await expect(
          vaultAdapterAwsConfig.unlock({
            identity: null,
            exid: 'acme-prod',
            meta: { awsSsoUsername: 'alice@acme.com' },
            silent: true,
          }),
        ).rejects.toThrow('username mismatch persists');
      });
    });

    when('[t3] retry exhausted: still invalid after retry', () => {
      beforeEach(() => {
        // fromSSO never validates, even after retries
        const credentialsError = new Error(
          'The SSO session associated with this profile has expired',
        );
        credentialsError.name = 'CredentialsProviderError';
        mockFromSSO.mockRejectedValue(credentialsError);
        getAllAwsSsoCacheEntriesMock.mockReturnValue([
          {
            file: 'cached-token.json',
            filePath: '/home/test/.aws/sso/cache/cached-token.json',
            startUrl: 'https://example.awsapps.com/start',
            accessToken: 'token',
            region: 'us-east-1',
            expiresAt: '2026-04-30T23:59:59Z',
          },
        ]);
        loginMock.mockImplementation(async () =>
          genSampleAwsSsoLoginResult({ status: 'approved' }),
        );
      });

      then('throws session still invalid error', async () => {
        await expect(
          vaultAdapterAwsConfig.unlock({
            identity: null,
            exid: 'acme-prod',
            meta: { awsSsoUsername: 'alice@acme.com' },
            silent: true,
          }),
        ).rejects.toThrow('sso login failed; session still invalid');
      });
    });

    when(
      '[t4] the recovery (second) login itself fails or is cancelled',
      () => {
        // .what = vision edge case: "user cancels second login → throws after retry"
        // .why = distinct from [t3]: here the retry login process exits non-zero
        //        (cancel/failure) before re-validation, so the throw comes from
        //        triggerSsoLogin inside confirmSsoSessionForUser, not from a
        //        still-invalid session
        beforeEach(() => {
          // valid session throughout, but wrong user → forces mode-2 recovery
          mockFromSSO.mockResolvedValue({
            accessKeyId: 'AKIA...',
            secretAccessKey: 'secret',
            sessionToken: 'token',
          });
          execMock.mockImplementation(
            genExecMockWithUsernameSequence(['bob@acme.com']),
          );
          getAllAwsSsoCacheEntriesMock.mockReturnValue([
            {
              file: 'cached-token.json',
              filePath: '/home/test/.aws/sso/cache/cached-token.json',
              startUrl: 'https://example.awsapps.com/start',
              accessToken: 'valid-access-token',
              region: 'us-east-1',
              expiresAt: '2026-04-30T23:59:59Z',
            },
          ]);
          // first login (initial re-auth) succeeds; second login (recovery) fails
          let loginCount = 0;
          loginMock.mockImplementation(async () => {
            const exitCode = loginCount === 0 ? 0 : 1;
            loginCount += 1;
            return genSampleAwsSsoLoginResult({
              status: exitCode === 0 ? 'approved' : 'failed',
              exitCode,
            });
          });
        });

        then('throws aws sso login failed (no infinite loop)', async () => {
          await expect(
            vaultAdapterAwsConfig.unlock({
              identity: null,
              exid: 'acme-prod',
              meta: { awsSsoUsername: 'alice@acme.com' },
              silent: true,
            }),
          ).rejects.toThrow('aws sso login failed');
        });

        then('attempts exactly two logins then stops', async () => {
          await vaultAdapterAwsConfig
            .unlock({
              identity: null,
              exid: 'acme-prod',
              meta: { awsSsoUsername: 'alice@acme.com' },
              silent: true,
            })
            .catch(() => undefined);
          // login 1 = initial re-auth (ok), login 2 = recovery (fails) → bounded
          expect(loginMock).toHaveBeenCalledTimes(2);
        });
      },
    );
  });

  given('[case4] set flow', () => {
    beforeEach(() => {
      // mock fromSSO to succeed (validates with AWS SSO servers)
      mockFromSSO.mockResolvedValue({
        accessKeyId: 'AKIA...',
        secretAccessKey: 'secret',
        sessionToken: 'token',
      });
      // mock export-credentials and sts get-caller-identity
      execMock.mockImplementation((cmd: string, callback: any) => {
        if (cmd.includes('aws configure export-credentials')) {
          callback(null, {
            stdout: [
              'AWS_ACCESS_KEY_ID=AKIA_FIXTURE_EXAMPLE',
              'AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
              'AWS_SESSION_TOKEN=FwoGZXIvYXdzEBYaDK...',
              'AWS_CREDENTIAL_EXPIRATION=2026-04-14T12:00:00Z',
            ].join('\n'),
            stderr: '',
          });
        } else if (cmd.includes('aws sts get-caller-identity')) {
          callback(null, {
            stdout:
              '{"Account":"123456789012","Arn":"arn:aws:sts::123456789012:assumed-role/MyRole/alice@acme.com"}',
            stderr: '',
          });
        }
        return {} as any;
      });
    });

    when('[t0] set called with exid (profile name)', () => {
      then('completes without error', async () => {
        await expect(
          vaultAdapterAwsConfig.set({
            slug: 'acme.prod.AWS_PROFILE',
            exid: 'acme-prod',
          }),
        ).resolves.toEqual({
          exid: 'acme-prod',
          mech: 'EPHEMERAL_VIA_AWS_SSO',
          meta: { awsSsoUsername: 'alice@acme.com' },
        });
      });
    });

    when('[t1] set called with exid (profile name via host manifest)', () => {
      then('completes without error', async () => {
        await expect(
          vaultAdapterAwsConfig.set({
            slug: 'acme.prod.AWS_PROFILE',
            exid: 'acme-prod',
          }),
        ).resolves.toEqual({
          exid: 'acme-prod',
          mech: 'EPHEMERAL_VIA_AWS_SSO',
          meta: { awsSsoUsername: 'alice@acme.com' },
        });
      });
    });

    when('[t2] set called without exid and not TTY', () => {
      then('throws error', async () => {
        // stdin.isTTY is false in test context
        await expect(
          vaultAdapterAwsConfig.set({
            slug: 'acme.prod.AWS_PROFILE',
          }),
        ).rejects.toThrow(
          'aws.config set requires a profile name (--exid or guided setup)',
        );
      });
    });

    when('[t3] set called with invalid profile (profile not in config)', () => {
      then('throws error with profile name', async () => {
        // note: mock only has acme-prod profile, bogus-profile does not exist
        await expect(
          vaultAdapterAwsConfig.set({
            slug: 'acme.prod.AWS_PROFILE',
            exid: 'bogus-profile',
          }),
        ).rejects.toThrow(
          "aws profile 'bogus-profile' not found in ~/.aws/config",
        );
      });
    });

    when(
      '[t4] set called with exid whose sso session is not valid, on a headless box',
      () => {
        // an ssh session never opens a local browser, so the box can do device code only
        const sshBefore = process.env['SSH_CONNECTION'];
        beforeEach(() => {
          process.env['SSH_CONNECTION'] = '203.0.113.1 50000 198.51.100.1 22';
        });
        afterEach(() => {
          if (sshBefore === undefined) delete process.env['SSH_CONNECTION'];
          if (sshBefore !== undefined)
            process.env['SSH_CONNECTION'] = sshBefore;
        });
        beforeEach(() => {
          // the session check fails, so set refuses before it records the key
          const credentialsError = new Error(
            'The SSO session associated with this profile has expired',
          );
          credentialsError.name = 'CredentialsProviderError';
          mockFromSSO.mockRejectedValue(credentialsError);
        });

        then(
          'the hint names the device-code login, the one flow this box can do',
          async () => {
            const error = await getError(
              vaultAdapterAwsConfig.set({
                slug: 'acme.prod.AWS_PROFILE',
                exid: 'acme-prod',
              }),
            );
            expect(error).toBeInstanceOf(ConstraintError);
            expect(error.message).toContain(
              'run: aws sso login --profile acme-prod --use-device-code',
            );
            expect(error.message).toContain(
              'then re-run this same keyrack set',
            );
            expect(error.message).toMatchSnapshot();
          },
        );
      },
    );

    when(
      '[t5] set called with exid whose sso session is not valid, on a box where a browser can open',
      () => {
        // a local desktop session: no ssh, a display, and a browser launcher on PATH
        const envBefore = {
          SSH_CONNECTION: process.env['SSH_CONNECTION'],
          SSH_TTY: process.env['SSH_TTY'],
          DISPLAY: process.env['DISPLAY'],
          BROWSER: process.env['BROWSER'],
        };
        beforeEach(() => {
          delete process.env['SSH_CONNECTION'];
          delete process.env['SSH_TTY'];
          process.env['DISPLAY'] = ':99';
          process.env['BROWSER'] = 'true';
        });
        afterEach(() => {
          Object.entries(envBefore).map(([name, value]) => {
            if (value === undefined) delete process.env[name];
            if (value !== undefined) process.env[name] = value;
          });
        });
        beforeEach(() => {
          // the session check fails, so set refuses before it records the key
          const credentialsError = new Error(
            'The SSO session associated with this profile has expired',
          );
          credentialsError.name = 'CredentialsProviderError';
          mockFromSSO.mockRejectedValue(credentialsError);
        });

        then(
          'the hint names the browser login, then the re-run of the set',
          async () => {
            const error = await getError(
              vaultAdapterAwsConfig.set({
                slug: 'acme.prod.AWS_PROFILE',
                exid: 'acme-prod',
              }),
            );
            expect(error).toBeInstanceOf(ConstraintError);
            expect(error.message).toContain(
              'run: aws sso login --profile acme-prod, then re-run this same keyrack set',
            );
            expect(error.message).not.toContain('--use-device-code');
            expect(error.message).toMatchSnapshot();
          },
        );
      },
    );
  });

  given('[case5] del flow', () => {
    when('[t0] del called', () => {
      then('completes without error (no-op)', async () => {
        await expect(
          vaultAdapterAwsConfig.del({
            slug: 'acme.prod.AWS_PROFILE',
            mech: null,
            meta: null,
          }),
        ).resolves.toBeUndefined();
      });
    });
  });

  given('[case6] relock flow with exid', () => {
    when('[t0] relock called with exid', () => {
      beforeEach(() => {
        // mock SSO cache with entry for target domain
        getAllAwsSsoCacheEntriesMock.mockReturnValue([
          {
            file: 'cached-token.json',
            filePath: '/home/test/.aws/sso/cache/cached-token.json',
            startUrl: 'https://example.awsapps.com/start',
            accessToken: 'valid-access-token',
            region: 'us-east-1',
            expiresAt: '2026-04-30T23:59:59Z',
          },
        ]);
      });

      then('deletes cache files for target domain', async () => {
        await vaultAdapterAwsConfig.relock!({
          slug: 'acme.prod.AWS_PROFILE',
          exid: 'acme-prod',
        });

        // should delete the cached token file for example.awsapps.com/start
        expect(unlinkSyncMock).toHaveBeenCalled();
      });
    });

    when('[t1] relock called without matched cache files', () => {
      beforeEach(() => {
        // mock SSO cache with entry for different domain (no match)
        getAllAwsSsoCacheEntriesMock.mockReturnValue([
          {
            file: 'other-token.json',
            filePath: '/home/test/.aws/sso/cache/other-token.json',
            startUrl: 'https://other-domain.awsapps.com/start',
            accessToken: 'other-token',
            region: 'us-east-1',
            expiresAt: '2026-04-30T23:59:59Z',
          },
        ]);
      });

      then('completes without file deletion', async () => {
        await vaultAdapterAwsConfig.relock!({
          slug: 'acme.prod.AWS_PROFILE',
          exid: 'acme-prod',
        });

        expect(unlinkSyncMock).not.toHaveBeenCalled();
      });
    });
  });

  /**
   * .what = the READ side of the reach refusal, which this vault did not hold until 2026-08-06
   * .why = `set` refused a reach; `get` accepted `input.reach` and never read it. that
   *        asymmetry made the guarantee a property of ONE write path rather than of the vault
   *        — a hand-edited manifest, or any future write that bypasses `vault.set`, produces
   *        an entry this read would answer with the REACHLESS sso profile: a live credential
   *        for a reach the caller never asked for (e18's class)
   *
   * .note = every peer vault already holds this line, one way or the other. `os.envvar` and
   *         `github.secrets` assert on read; `os.direct` and `os.secure` bake the reach into
   *         the storage ADDRESS, so a mismatched reach structurally cannot retrieve the wrong
   *         entry. `aws.config` alone trusted "no caller will ever do that", which is the one
   *         form of the guarantee this design accepts nowhere else
   */
  given('[case9] a reach-ask on the read side', () => {
    when('[t0] get is called with a reach', () => {
      // ⚠️ THE clamp — absent the guard this resolves to a grant for the reachless profile
      then(
        'it throws rather than answer with the reachless profile',
        async () => {
          const error = await getError(
            vaultAdapterAwsConfig.get({
              slug: 'acme.prod.AWS_PROFILE',
              exid: 'acme-prod',
              reach: { exid: 'beav@ehmpathy.com' },
            }),
          );

          expect(error).toBeInstanceOf(ConstraintError);
          expect(error.message).toContain('--reach does not apply');
        },
      );
    });

    when('[t1] the same get omits the reach', () => {
      then('e1: the reachless read is byte-identical to today', async () => {
        const grant = await vaultAdapterAwsConfig.get({
          slug: 'acme.prod.AWS_PROFILE',
          exid: 'acme-prod',
        });

        expect(grant).not.toBeNull();
        expect(grant?.key.secret).toEqual('acme-prod');
      });
    });
  });
});
