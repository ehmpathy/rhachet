import { MalfunctionError } from 'helpful-errors';
import { sleep } from 'iso-time';
import {
  genTempDir,
  getError,
  given,
  then,
  useBeforeAll,
  when,
} from 'test-fns';

import {
  type AwsSsoOidcStubTokenAnswer,
  genAwsSsoOidcStub,
} from '@src/.test/infra/genAwsSsoOidcStub';
import { setProcessEnvVar } from '@src/.test/infra/setProcessEnvVar';
import { daoAwsSsoDeviceLogin } from '@src/access/daos/daoAwsSsoDeviceLogin';

import {
  existsSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { asAwsSsoTokenCachePath } from './asAwsSsoTokenCachePath';
import { getOneAwsSsoLoginSlot } from './getOneAwsSsoLoginSlot';
import { invokeAwsSsoDeviceLogin } from './invokeAwsSsoDeviceLogin';

const PROFILE = 'acme.dev';
const SESSION = 'acme';
const START_URL = 'https://acme.awsapps.com/start';
const TOKEN_APPROVED: AwsSsoOidcStubTokenAnswer = {
  accessToken: 'stub-access-token-sentinel',
  expiresInSeconds: 28_800,
  refreshToken: null,
};

/**
 * .what = one case's box: its own home, runtime dir, aws config, and sso-oidc stub
 * .why = the record lives under the runtime dir and the token under the home; each case owns
 *        both, so no case reads what another left, and the host's ~/.aws is never touched
 */
const useDeviceLoginScene = (input: {
  slug: string;
  expiresInSeconds?: number;
}) => {
  const envBefore = {
    HOME: process.env['HOME'],
    XDG_RUNTIME_DIR: process.env['XDG_RUNTIME_DIR'],
    AWS_CONFIG_FILE: process.env['AWS_CONFIG_FILE'],
    AWS_ENDPOINT_URL_SSO_OIDC: process.env['AWS_ENDPOINT_URL_SSO_OIDC'],
  };
  const scene = useBeforeAll(async () => {
    const dir = genTempDir({ slug: input.slug });
    const configFile = join(dir, 'aws.config');
    writeFileSync(
      configFile,
      [
        `[profile ${PROFILE}]`,
        `sso_session = ${SESSION}`,
        'sso_account_id = 123456789012',
        'sso_role_name = dev',
        '',
        `[sso-session ${SESSION}]`,
        `sso_start_url = ${START_URL}`,
        'sso_region = us-east-1',
        '',
      ].join('\n'),
    );
    const stub = await genAwsSsoOidcStub({
      expiresInSeconds: input.expiresInSeconds,
    });
    setProcessEnvVar({ name: 'HOME', value: dir });
    setProcessEnvVar({ name: 'XDG_RUNTIME_DIR', value: dir });
    setProcessEnvVar({ name: 'AWS_CONFIG_FILE', value: configFile });
    setProcessEnvVar({
      name: 'AWS_ENDPOINT_URL_SSO_OIDC',
      value: stub.endpoint,
    });
    const slot = getOneAwsSsoLoginSlot({ profileName: PROFILE, configFile });
    const tokenPath = asAwsSsoTokenCachePath({
      homeDir: dir,
      sessionName: SESSION,
      startUrl: START_URL,
    });
    return { dir, stub, slot, tokenPath };
  });
  afterAll(async () => {
    Object.entries(envBefore).forEach(([name, value]) =>
      setProcessEnvVar({ name, value }),
    );
    await scene.stub.close();
  });

  // how many of each call the stub saw since a given count of calls
  const getCallsSince = (callsBefore: number) => {
    const made = scene.stub.calls.slice(callsBefore);
    const count = (path: string): number =>
      made.filter((each) => each.path === path).length;
    return {
      register: count('/client/register'),
      start: count('/device_authorization'),
      token: count('/token'),
    };
  };

  // one run, with its stdout captured, and the calls it made
  const run = async (runInput: {
    answers: AwsSsoOidcStubTokenAnswer[];
    isLiveReader?: boolean;
  }) => {
    scene.stub.setTokenAnswers(runInput.answers);
    const callsBefore = scene.stub.calls.length;
    const lines: string[] = [];
    const spy = jest
      .spyOn(console, 'log')
      .mockImplementation((line: unknown) => {
        lines.push(String(line));
      });
    try {
      const result = await invokeAwsSsoDeviceLogin({
        profileName: PROFILE,
        slot: scene.slot,
        isLiveReader: runInput.isLiveReader ?? false,
        timeoutMs: 30_000,
        indent: '   │  ',
      });
      return {
        result,
        stdout: lines.join('\n'),
        calls: getCallsSince(callsBefore),
      };
    } finally {
      spy.mockRestore();
    }
  };

  return { scene, run };
};

describe('invokeAwsSsoDeviceLogin', () => {
  given(
    '[case1] a box with no live reader, and a profile on an sso session',
    () => {
      const { scene, run } = useDeviceLoginScene({ slug: 'device-login-c1' });

      when('[t0] the first run', () => {
        const first = useBeforeAll(async () => run({ answers: [] }));

        then('it detaches, and names the last good minute', () => {
          expect(first.result.status).toEqual('detached');
          expect(first.result.lastGoodAt).not.toEqual(null);
        });

        then('it starts one login, and asks for no token', () => {
          expect(first.calls).toEqual({ register: 1, start: 1, token: 0 });
        });

        then('it shows the link and the code, and never the secrets', () => {
          expect(first.stdout).toContain(scene.stub.sentinels.userCode);
          expect(first.stdout).toContain('not yet approved');
          expect(first.stdout).not.toContain(scene.stub.sentinels.deviceCode);
          expect(first.stdout).not.toContain(scene.stub.sentinels.clientSecret);
        });

        then('the record is left for a re-run', () => {
          expect(daoAwsSsoDeviceLogin.getOne(scene.slot).status).toEqual(
            'found',
          );
        });
      });

      when('[t1] a re-run before the approval', () => {
        then('it asks once, and shows the same code', async () => {
          const rerun = await run({ answers: ['unapproved'] });
          expect(rerun.result.status).toEqual('detached');
          expect(rerun.calls).toEqual({ register: 0, start: 0, token: 1 });
          expect(rerun.stdout).toContain(scene.stub.sentinels.userCode);
        });
      });

      when('[t2] a re-run inside the interval of the last ask', () => {
        then('it asks naught, and shows the same code', async () => {
          const rerun = await run({ answers: ['unapproved'] });
          expect(rerun.result.status).toEqual('detached');
          expect(rerun.calls).toEqual({ register: 0, start: 0, token: 0 });
        });
      });

      when('[t3] a re-run after the approval', () => {
        then(
          'it writes the token file at 0600 and drops the record',
          async () => {
            await sleep(1_100);
            const rerun = await run({ answers: [TOKEN_APPROVED] });
            expect(rerun.result.status).toEqual('approved');
            expect(rerun.calls.token).toEqual(1);
            expect({
              home: process.env['HOME'],
              names: existsSync(dirname(scene.tokenPath))
                ? readdirSync(dirname(scene.tokenPath))
                : null,
            }).toEqual({
              home: scene.dir,
              names: [basename(scene.tokenPath)],
            });
            expect(statSync(scene.tokenPath).mode & 0o777).toEqual(0o600);
            expect(
              JSON.parse(readFileSync(scene.tokenPath, 'utf8')),
            ).toMatchObject({
              startUrl: START_URL,
              region: 'us-east-1',
            });
            expect(daoAwsSsoDeviceLogin.getOne(scene.slot).status).toEqual(
              'absent',
            );
            expect(rerun.stdout).not.toContain('stub-access-token-sentinel');
          },
        );
      });
    },
  );

  given('[case2] the sponsor declines the code', () => {
    const { scene, run } = useDeviceLoginScene({ slug: 'device-login-c2' });

    when('[t0] a re-run after the decline', () => {
      then('it says so, and a fresh code follows', async () => {
        await run({ answers: [] });
        const rerun = await run({ answers: ['declined'] });
        expect(rerun.result.status).toEqual('detached');
        expect(rerun.calls).toEqual({ register: 1, start: 1, token: 1 });
        expect(rerun.stdout).toContain('declined the prior code');
        expect(daoAwsSsoDeviceLogin.getOne(scene.slot).status).toEqual('found');
      });
    });
  });

  given('[case3] the code dies before the re-run', () => {
    const { run } = useDeviceLoginScene({
      slug: 'device-login-c3',
      expiresInSeconds: 1,
    });

    when('[t0] a re-run past its death', () => {
      then(
        'it asks aws naught of the dead code, and starts fresh',
        async () => {
          await run({ answers: [] });
          await sleep(1_100);
          const rerun = await run({ answers: [] });
          expect(rerun.calls).toEqual({ register: 1, start: 1, token: 0 });
          expect(rerun.stdout).toContain('the prior code expired;');
        },
      );
    });
  });

  given('[case4] aws cannot be reached on a re-run', () => {
    const { scene, run } = useDeviceLoginScene({ slug: 'device-login-c4' });

    when('[t0] the re-run asks for the token', () => {
      then('it fails as a malfunction, and keeps the record', async () => {
        await run({ answers: [] });
        const closed = await genAwsSsoOidcStub();
        await closed.close();
        setProcessEnvVar({
          name: 'AWS_ENDPOINT_URL_SSO_OIDC',
          value: closed.endpoint,
        });
        const error = await getError(run({ answers: [] }));
        setProcessEnvVar({
          name: 'AWS_ENDPOINT_URL_SSO_OIDC',
          value: scene.stub.endpoint,
        });
        expect(error).toBeInstanceOf(MalfunctionError);
        expect(error.message).toContain('could not be reached');
        expect(error.message).not.toContain(scene.stub.sentinels.deviceCode);
        expect(daoAwsSsoDeviceLogin.getOne(scene.slot).status).toEqual('found');
      });
    });
  });

  given('[case5] a live reader', () => {
    const { scene, run } = useDeviceLoginScene({ slug: 'device-login-c5' });

    when('[t0] the sponsor approves while it waits', () => {
      then('it asks each interval, then ends approved', async () => {
        const live = await run({
          isLiveReader: true,
          answers: ['unapproved', TOKEN_APPROVED],
        });
        expect(live.result.status).toEqual('approved');
        expect(live.calls).toEqual({ register: 1, start: 1, token: 2 });
        expect(live.stdout).not.toContain('not yet approved');
        expect(existsSync(scene.tokenPath)).toEqual(true);
      });
    });
  });

  given('[case6] a live reader, on a code inside its last 2 minutes', () => {
    // a code that dies in 100s is past its last good minute from the start
    const { scene, run } = useDeviceLoginScene({
      slug: 'device-login-c6',
      expiresInSeconds: 100,
    });

    when('[t0] the sponsor approves while it waits', () => {
      then(
        'it keeps the one code until the approval, since the margin is for a re-run',
        async () => {
          const live = await run({
            isLiveReader: true,
            answers: ['unapproved', 'unapproved', TOKEN_APPROVED],
          });
          expect(live.result.status).toEqual('approved');
          expect(live.calls).toEqual({ register: 1, start: 1, token: 3 });
          expect(live.stdout).not.toContain('ends in under 2m');
          expect(existsSync(scene.tokenPath)).toEqual(true);
        },
      );
    });
  });
});
