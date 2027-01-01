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
import { AWS_SSO_DEVICE_CLAIM_STALE_MS } from './awsSsoLoginBounds';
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
    const linesErr: string[] = [];
    const spy = jest
      .spyOn(console, 'log')
      .mockImplementation((line: unknown) => {
        lines.push(String(line));
      });
    const spyErr = jest
      .spyOn(console, 'error')
      .mockImplementation((line: unknown) => {
        linesErr.push(String(line));
      });
    const spyWarn = jest
      .spyOn(console, 'warn')
      .mockImplementation((line: unknown) => {
        linesErr.push(String(line));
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
        stderr: linesErr.join('\n'),
        calls: getCallsSince(callsBefore),
      };
    } finally {
      spy.mockRestore();
      spyErr.mockRestore();
      spyWarn.mockRestore();
    }
  };

  return { scene, run };
};

/**
 * .what = every file this login left on disk: in the record dir, and in the token cache dir
 * .why = the device code and the client secret are secrets; a test reads the disk whole, so a copy
 *        under any name (a temp, a redeem claim, a stale record) is found
 */
const getFilesOfLogin = (input: {
  slot: { target: string; configFile: string | null };
  tokenPath: string;
}): {
  recordDir: { name: string; content: string }[];
  tokenDir: { name: string; content: string }[];
} => {
  const getFilesIn = (dir: string): { name: string; content: string }[] =>
    existsSync(dir)
      ? Array.from(
          readdirSync(dir).filter((name) => statSync(join(dir, name)).isFile()),
          (name) => ({
            name,
            content: readFileSync(join(dir, name), 'utf8'),
          }),
        )
      : [];
  return {
    recordDir: getFilesIn(
      dirname(daoAwsSsoDeviceLogin.getOnePaths(input.slot).record),
    ),
    tokenDir: getFilesIn(dirname(input.tokenPath)),
  };
};

/** the names of the files whose content contains this exact json string value */
const getNamesThatContain = (input: {
  files: { name: string; content: string }[];
  value: string;
}): string[] =>
  Array.from(
    input.files.filter((file) =>
      file.content.includes(JSON.stringify(input.value)),
    ),
    (file) => file.name,
  );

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
          expect(rerun.stdout).toContain('the prior code expired\n');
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

  // the secret, through each way a login ends: no copy of the device code stays on disk, the client
  // secret lives only in the token file a reader needs it in, and no output ever shows either
  given('[case7] a login that ends in a redeem', () => {
    const { scene, run } = useDeviceLoginScene({ slug: 'device-login-c7' });

    when('[t0] the re-run after the approval', () => {
      const runs = useBeforeAll(async () => {
        const first = await run({ answers: [] });
        await sleep(1_100);
        const rerun = await run({ answers: [TOKEN_APPROVED] });
        return { first, rerun };
      });

      then('the login is approved', () => {
        expect(runs.rerun.result.status).toEqual('approved');
      });

      then(
        'the record dir has no file left: no record, temp, or redeem',
        () => {
          expect(
            getFilesOfLogin({ slot: scene.slot, tokenPath: scene.tokenPath })
              .recordDir,
          ).toEqual([]);
        },
      );

      then(
        'the device code is in no file; the client secret only in the token',
        () => {
          const files = getFilesOfLogin({
            slot: scene.slot,
            tokenPath: scene.tokenPath,
          });
          const all = [...files.recordDir, ...files.tokenDir];
          expect(
            getNamesThatContain({
              files: all,
              value: scene.stub.sentinels.deviceCode,
            }),
          ).toEqual([]);
          expect(
            getNamesThatContain({
              files: all,
              value: scene.stub.sentinels.clientSecret,
            }),
          ).toEqual([basename(scene.tokenPath)]);
        },
      );

      then('no output of either run shows a secret', () => {
        const output = [
          runs.first.stdout,
          runs.first.stderr,
          runs.rerun.stdout,
          runs.rerun.stderr,
        ].join('\n');
        expect(output).not.toContain(scene.stub.sentinels.deviceCode);
        expect(output).not.toContain(scene.stub.sentinels.clientSecret);
        expect(output).not.toContain('stub-access-token-sentinel');
      });
    });
  });

  given('[case8] a login that ends in a decline', () => {
    const { scene, run } = useDeviceLoginScene({ slug: 'device-login-c8' });

    when('[t0] the re-run after the decline', () => {
      const runs = useBeforeAll(async () => {
        const first = await run({ answers: [] });
        const rerun = await run({ answers: ['declined'] });
        return { first, rerun };
      });

      then('a fresh code follows', () => {
        expect(runs.rerun.calls).toEqual({ register: 1, start: 1, token: 1 });
      });

      then('the prior device code and client secret are in no file', () => {
        const files = getFilesOfLogin({
          slot: scene.slot,
          tokenPath: scene.tokenPath,
        });
        const all = [...files.recordDir, ...files.tokenDir];
        expect(
          getNamesThatContain({
            files: all,
            value: scene.stub.sentinels.deviceCode,
          }),
        ).toEqual([]);
        expect(
          getNamesThatContain({
            files: all,
            value: scene.stub.sentinels.clientSecret,
          }),
        ).toEqual([]);
      });

      then('the one file left is the fresh record: no temp, no redeem', () => {
        const { recordDir } = getFilesOfLogin({
          slot: scene.slot,
          tokenPath: scene.tokenPath,
        });
        expect(Array.from(recordDir, (file) => file.name)).toEqual([
          basename(daoAwsSsoDeviceLogin.getOnePaths(scene.slot).record),
        ]);
        expect(JSON.parse(recordDir[0]!.content)).toMatchObject({
          deviceCode: `${scene.stub.sentinels.deviceCode}-2`,
        });
      });

      then('no output of either run shows a secret', () => {
        const output = [
          runs.first.stdout,
          runs.first.stderr,
          runs.rerun.stdout,
          runs.rerun.stderr,
        ].join('\n');
        expect(output).not.toContain(scene.stub.sentinels.deviceCode);
        expect(output).not.toContain(scene.stub.sentinels.clientSecret);
      });
    });
  });

  given('[case9] a login that ends in an expiry', () => {
    const { scene, run } = useDeviceLoginScene({
      slug: 'device-login-c9',
      expiresInSeconds: 1,
    });

    when('[t0] the re-run past the death of the code', () => {
      const runs = useBeforeAll(async () => {
        const first = await run({ answers: [] });
        await sleep(1_100);
        const rerun = await run({ answers: [] });
        return { first, rerun };
      });

      then('a fresh code follows', () => {
        expect(runs.rerun.calls).toEqual({ register: 1, start: 1, token: 0 });
      });

      then('the prior device code and client secret are in no file', () => {
        const files = getFilesOfLogin({
          slot: scene.slot,
          tokenPath: scene.tokenPath,
        });
        const all = [...files.recordDir, ...files.tokenDir];
        expect(
          getNamesThatContain({
            files: all,
            value: scene.stub.sentinels.deviceCode,
          }),
        ).toEqual([]);
        expect(
          getNamesThatContain({
            files: all,
            value: scene.stub.sentinels.clientSecret,
          }),
        ).toEqual([]);
      });

      then('the one file left is the fresh record: no temp, no redeem', () => {
        const { recordDir } = getFilesOfLogin({
          slot: scene.slot,
          tokenPath: scene.tokenPath,
        });
        expect(Array.from(recordDir, (file) => file.name)).toEqual([
          basename(daoAwsSsoDeviceLogin.getOnePaths(scene.slot).record),
        ]);
      });

      then('no output of either run shows a secret', () => {
        const output = [
          runs.first.stdout,
          runs.first.stderr,
          runs.rerun.stdout,
          runs.rerun.stderr,
        ].join('\n');
        expect(output).not.toContain(scene.stub.sentinels.deviceCode);
        expect(output).not.toContain(scene.stub.sentinels.clientSecret);
      });
    });
  });

  given('[case10] a run killed between its redeem claim and its answer', () => {
    const { scene, run } = useDeviceLoginScene({ slug: 'device-login-c10' });

    // the killed run: it renamed the record to its redeem name, then died before it asked
    const killed = useBeforeAll(async () => {
      await run({ answers: [] });
      const claim = daoAwsSsoDeviceLogin.findsertRedeemClaim(scene.slot);
      return {
        redeemPath: daoAwsSsoDeviceLogin.getOnePaths(scene.slot).redeem,
        claimed: claim !== null,
      };
    });

    then('the redeem file is left, with the secret in it', () => {
      expect(killed.claimed).toEqual(true);
      expect(readFileSync(killed.redeemPath, 'utf8')).toContain(
        JSON.stringify(scene.stub.sentinels.deviceCode),
      );
    });

    when('[t0] a re-run past the stale bound', () => {
      const rerun = useBeforeAll(async () => {
        /**
         * .mock = Date.now, pushed past the stale bound
         * .why = a claim's age is its ctime, which no call can set back; a real wait would cost
         *        AWS_SSO_DEVICE_CLAIM_STALE_MS (60s) per run. the file, the rename, and aws are real
         * .real = isAwsSsoLoginClaimStale.test.ts proves the bound itself
         */
        const nowReal = Date.now.bind(Date);
        const spyNow = jest
          .spyOn(Date, 'now')
          .mockImplementation(
            () => nowReal() + AWS_SSO_DEVICE_CLAIM_STALE_MS + 1_000,
          );
        try {
          return await run({ answers: [] });
        } finally {
          spyNow.mockRestore();
        }
      });

      then('the stale redeem file is removed, with the secret in it', () => {
        expect(existsSync(killed.redeemPath)).toEqual(false);
        const files = getFilesOfLogin({
          slot: scene.slot,
          tokenPath: scene.tokenPath,
        });
        expect(
          getNamesThatContain({
            files: [...files.recordDir, ...files.tokenDir],
            value: scene.stub.sentinels.deviceCode,
          }),
        ).toEqual([]);
      });

      then('a fresh code follows, in the one record left', () => {
        expect(rerun.calls).toEqual({ register: 1, start: 1, token: 0 });
        const { recordDir } = getFilesOfLogin({
          slot: scene.slot,
          tokenPath: scene.tokenPath,
        });
        expect(Array.from(recordDir, (file) => file.name)).toEqual([
          basename(daoAwsSsoDeviceLogin.getOnePaths(scene.slot).record),
        ]);
      });

      then('no output shows a secret', () => {
        const output = [rerun.stdout, rerun.stderr].join('\n');
        expect(output).not.toContain(scene.stub.sentinels.deviceCode);
        expect(output).not.toContain(scene.stub.sentinels.clientSecret);
      });
    });
  });
});
