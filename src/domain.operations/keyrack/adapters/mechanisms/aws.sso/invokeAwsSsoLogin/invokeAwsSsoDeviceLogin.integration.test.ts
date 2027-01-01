import { ConstraintError, MalfunctionError } from 'helpful-errors';
import { asIsoTimeStamp, type IsoDuration, sleep } from 'iso-time';
import {
  genTempDir,
  getError,
  given,
  then,
  useBeforeAll,
  when,
} from 'test-fns';

import { genSampleAwsSsoOidcTokenApproved } from '@src/.test/assets/genSampleAwsSsoOidcTokenApproved';
import {
  type AwsSsoOidcStubTokenAnswer,
  genAwsSsoOidcStub,
} from '@src/.test/infra/genAwsSsoOidcStub';
import { setAwsSsoDeviceSlotFile } from '@src/.test/infra/setAwsSsoDeviceSlotFile';
import { setProcessEnvVar } from '@src/.test/infra/setProcessEnvVar';
import { daoAwsSsoDeviceLogin } from '@src/access/daos/daoAwsSsoDeviceLogin';
import { daoAwsSsoLoginInflight } from '@src/access/daos/daoAwsSsoLoginInflight';

import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { hostname } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { asAwsSsoTokenCachePath } from './asAwsSsoTokenCachePath';
import { AWS_SSO_DEVICE_CLAIM_STALE_MS } from './awsSsoLoginBounds';
import { getOneAwsSsoLoginSlot } from './getOneAwsSsoLoginSlot';
import { invokeAwsSsoDeviceLogin } from './invokeAwsSsoDeviceLogin';
import { setAwsSsoDeviceLoginRedeemed } from './setAwsSsoDeviceLoginRedeemed';
import { setAwsSsoDeviceLoginStarted } from './setAwsSsoDeviceLoginStarted';

const PROFILE = 'acme.dev';
const SESSION = 'acme';
const START_URL = 'https://acme.awsapps.com/start';
const TOKEN_APPROVED = genSampleAwsSsoOidcTokenApproved();

/**
 * .what = one case's box: its own home, runtime dir, aws config, and sso-oidc stub
 * .why = the record lives under the runtime dir and the token under the home; each case owns
 *        both, so no case reads what another left, and the host's ~/.aws is never touched
 */
const useDeviceLoginScene = (input: {
  slug: string;
  expiresIn?: IsoDuration;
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
    const stub = await genAwsSsoOidcStub({ expiresIn: input.expiresIn });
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
  const getCallsSince = (input: { callsBefore: number }) => {
    const made = scene.stub.calls.slice(input.callsBefore);
    const count = (of: { path: string }): number =>
      made.filter((each) => each.path === of.path).length;
    return {
      register: count({ path: '/client/register' }),
      start: count({ path: '/device_authorization' }),
      token: count({ path: '/token' }),
    };
  };

  // one run, with its stdout captured, and the calls it made
  const run = async (runInput: {
    answers: AwsSsoOidcStubTokenAnswer[];
    isLiveReader?: boolean;
    timeout?: IsoDuration;
  }) => {
    scene.stub.setTokenAnswers({ answers: runInput.answers });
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
        timeout: runInput.timeout ?? { seconds: 30 },
        indent: '   │  ',
      });
      return {
        result,
        stdout: lines.join('\n'),
        stderr: linesErr.join('\n'),
        calls: getCallsSince({ callsBefore }),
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
  const getFilesIn = (of: {
    dir: string;
  }): { name: string; content: string }[] =>
    existsSync(of.dir)
      ? Array.from(
          readdirSync(of.dir).filter((name) =>
            statSync(join(of.dir, name)).isFile(),
          ),
          (name) => ({
            name,
            content: readFileSync(join(of.dir, name), 'utf8'),
          }),
        )
      : [];
  return {
    recordDir: getFilesIn({
      dir: dirname(daoAwsSsoDeviceLogin.getOnePaths(input.slot).record),
    }),
    tokenDir: getFilesIn({ dir: dirname(input.tokenPath) }),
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

/**
 * .what = claim the redeem of the record the slot shows now, as a re-run judged it due
 * .why = a claim names the record it judged by its stamp, so a test reads the slot first, as a run does
 */
const findsertRedeemClaimOfSlot = (input: {
  slot: { target: string; configFile: string | null };
}): ReturnType<typeof daoAwsSsoDeviceLogin.findsertRedeemClaim> => {
  const found = daoAwsSsoDeviceLogin.getOne(input.slot);
  if (found.status !== 'found') return null;
  return daoAwsSsoDeviceLogin.findsertRedeemClaim({
    slot: input.slot,
    stamp: found.stamp,
  });
};

/**
 * .what = an error as a caller reads it, with what varies per box masked
 * .why = each refusal a caller reads is a contract, so it is snapped whole; the temp dir, the
 *        stub's port, and the uid vary per run and per box
 */
const asErrorSnapshotSafe = (input: {
  error: Error;
  dir: string;
}): { class: string; message: string } => ({
  class: input.error.constructor.name,
  message: input.error.message
    .split(input.dir)
    .join('__DIR__')
    .replace(/127\.0\.0\.1:\d+/g, '127.0.0.1:__PORT__')
    // the uid names the dir; the record in it is named by a hash of the temp config path
    .replace(
      /keyrack\.sso-login\.\d+(?=\/|;|"|\s|$)/gm,
      'keyrack.sso-login.__UID__',
    )
    .replace(
      /keyrack\.sso-login\.[0-9a-f]{16}\./g,
      'keyrack.sso-login.__HASH__.',
    )
    .replace(/"(uid|owner)": \d+/g, '"$1": "__UID__"'),
});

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
        then(
          'it waits out the interval, asks once, and only then says not yet approved',
          async () => {
            const rerun = await run({ answers: ['unapproved'] });
            expect(rerun.result.status).toEqual('detached');
            expect(rerun.calls).toEqual({ register: 0, start: 0, token: 1 });
            expect(rerun.stdout).toContain('asks aws again in 1s');
            expect(rerun.stdout).toContain('not yet approved');

            // the frame the early re-run shows: the wait line sits between the code and the verdict
            expect(
              rerun.stdout
                .replace(/within (?:\d+m )?\d+s$/gm, 'within __TIME_LEFT__')
                .replace(/\(this box\), .*$/gm, '(this box), __AGE__')
                .split(hostname())
                .join('__HOSTNAME__'),
            ).toMatchSnapshot();
          },
        );
      });

      when(
        '[t3] a re-run right after the approval, inside the interval',
        () => {
          then(
            'it redeems the approval, writes the token file at 0600, and drops the record',
            async () => {
              const rerun = await run({ answers: [TOKEN_APPROVED] });
              expect(rerun.result.status).toEqual('approved');
              expect(rerun.calls.token).toEqual(1);
              expect(rerun.stdout).not.toContain('not yet approved');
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
        },
      );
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
      expiresIn: { seconds: 1 },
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
        expect(
          asErrorSnapshotSafe({ error, dir: scene.dir }),
        ).toMatchSnapshot();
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
      expiresIn: { seconds: 100 },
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

  // the stub gives every login one user code, as aws may; the fresh login is told apart by its
  // device code, so its prompt still renders
  given('[case24] a live reader whose code expires while it waits', () => {
    const { scene, run } = useDeviceLoginScene({ slug: 'device-login-c24' });

    when(
      '[t0] aws says the code expired, then the sponsor approves the fresh one',
      () => {
        then(
          'the fresh login renders its own prompt before the approval',
          async () => {
            const live = await run({
              isLiveReader: true,
              answers: ['expired', TOKEN_APPROVED],
            });
            expect(live.result.status).toEqual('approved');
            expect(live.calls).toEqual({ register: 2, start: 2, token: 2 });
            expect(live.stdout.split('user_code=STUB-CODE').length - 1).toEqual(
              2,
            );
            expect(live.stdout.indexOf('a fresh one follows')).toBeLessThan(
              live.stdout.lastIndexOf('user_code=STUB-CODE'),
            );
            expect(existsSync(scene.tokenPath)).toEqual(true);
          },
        );
      },
    );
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
      expiresIn: { seconds: 1 },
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
      const claim = findsertRedeemClaimOfSlot({ slot: scene.slot });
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
         * .real = isAwsSsoDeviceClaimStale.test.ts proves the bound itself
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

  given(
    '[case25] a peer starts a fresh login while a redeem is in flight',
    () => {
      const { scene, run } = useDeviceLoginScene({ slug: 'device-login-c25' });

      when(
        '[t0] aws says not yet, and the slot now has the peer record',
        () => {
          const redeem = useBeforeAll(async () => {
            await run({ answers: [] });
            const claim = findsertRedeemClaimOfSlot({ slot: scene.slot });
            if (!claim)
              throw new MalfunctionError('the redeem claim was not taken', {
                slot: scene.slot,
                hint: 'the first run should leave a record to claim; check its answers',
              });
            // the slot is empty while the claim is out, so a peer may start its own login there
            const peer = {
              ...claim.record,
              userCode: 'WXYZ-PEER',
              deviceCode: 'peer-code',
            };
            setAwsSsoDeviceSlotFile({
              slot: scene.slot,
              at: 'record',
              record: peer,
            });
            scene.stub.setTokenAnswers({ answers: ['unapproved'] });
            const result = await setAwsSsoDeviceLoginRedeemed({
              profileName: PROFILE,
              slot: scene.slot,
              claim: claim.claim,
              record: claim.record,
              tokenPath: scene.tokenPath,
            });
            return { result, peer };
          });

          then('it hands back the peer record, whose code the slot has', () => {
            expect(redeem.result).toMatchObject({
              status: 'alive',
              found: { record: { userCode: 'WXYZ-PEER' } },
            });
            expect(daoAwsSsoDeviceLogin.getOne(scene.slot)).toMatchObject({
              status: 'found',
              record: { userCode: 'WXYZ-PEER' },
            });
          });
        },
      );
    },
  );

  given('[case26] a peer redeemed before this call ever saw the login', () => {
    const { scene, run } = useDeviceLoginScene({ slug: 'device-login-c26' });

    when(
      '[t0] the slot is empty, and a token newer than this run is there',
      () => {
        then('it ends approved, and starts no second login', async () => {
          // the peer's token lands after this run began; a later mtime stands in for that order
          mkdirSync(dirname(scene.tokenPath), { recursive: true, mode: 0o700 });
          writeFileSync(scene.tokenPath, '{}', { mode: 0o600 });
          const later = new Date(Date.now() + 60_000);
          utimesSync(scene.tokenPath, later, later);
          const rerun = await run({ answers: [] });
          expect(rerun.result.status).toEqual('approved');
          expect(rerun.calls).toEqual({ register: 0, start: 0, token: 0 });
          expect(rerun.stdout).not.toContain('user_code=');
        });
      },
    );
  });

  given('[case11] aws asks the re-run to slow down', () => {
    const { scene, run } = useDeviceLoginScene({ slug: 'device-login-c11' });

    when('[t0] a re-run meets a slow down', () => {
      const rerun = useBeforeAll(async () => {
        await run({ answers: [] });
        return run({ answers: ['slowed'] });
      });

      then('the same code stays, and the login lives', () => {
        expect(rerun.result.status).toEqual('detached');
        expect(rerun.calls).toEqual({ register: 0, start: 0, token: 1 });
        expect(rerun.stdout).toContain(scene.stub.sentinels.userCode);
      });

      then('the interval grows by 5s, as RFC 8628 §3.5 asks', () => {
        const found = daoAwsSsoDeviceLogin.getOne(scene.slot);
        expect(found.status).toEqual('found');
        // the stub asks for 1s; the slow down adds 5s to it, for this and every later ask
        expect(found.status === 'found' ? found.record.interval : null).toEqual(
          { seconds: 6 },
        );
      });
    });

    when('[t1] a re-run inside the grown interval', () => {
      then(
        'it waits out the grown interval before its one ask, so aws is never asked faster than it set',
        async () => {
          const found = daoAwsSsoDeviceLogin.getOne(scene.slot);
          const askedAt =
            found.status === 'found' ? found.record.askedAt : null;
          const next = await run({ answers: ['unapproved'] });
          expect(next.result.status).toEqual('detached');
          expect(next.calls).toEqual({ register: 0, start: 0, token: 1 });
          // the one ask came no sooner than 6s after the last
          const ask = scene.stub.calls
            .filter((each) => each.path === '/token')
            .at(-1);
          expect(
            Date.parse(ask?.at ?? '') - Date.parse(askedAt ?? ''),
          ).toBeGreaterThanOrEqual(6_000 - 50);
        },
      );
    });
  });

  given(
    '[case12] a re-run at the last good minute, not yet approved, with no live reader',
    () => {
      // a code that dies in 100s is past its last good minute from the start
      const { scene, run } = useDeviceLoginScene({
        slug: 'device-login-c12',
        expiresIn: { seconds: 100 },
      });

      when('[t0] the re-run asks, and the sponsor has not approved', () => {
        const runs = useBeforeAll(async () => {
          const first = await run({ answers: [] });
          const rerun = await run({ answers: ['unapproved'] });
          return { first, rerun };
        });

        then('it asks once, then starts a fresh code at once', () => {
          expect(runs.rerun.result.status).toEqual('detached');
          expect(runs.rerun.calls).toEqual({ register: 1, start: 1, token: 1 });
        });

        then(
          'it says the prior code ends in under 2m, before the fresh code',
          () => {
            const lines = runs.rerun.stdout.split('\n');
            const endedAt = lines.findIndex((line) =>
              line.includes('ends in under 2m'),
            );
            const codeAt = lines.findIndex((line) =>
              line.includes(scene.stub.sentinels.userCode),
            );
            expect(endedAt).toBeGreaterThan(-1);
            expect(codeAt).toBeGreaterThan(endedAt);
          },
        );

        then(
          'the prior device code is in no file; the fresh record has the next',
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
                value: `${scene.stub.sentinels.deviceCode}-2`,
              }),
            ).toEqual([
              basename(daoAwsSsoDeviceLogin.getOnePaths(scene.slot).record),
            ]);
          },
        );

        then('no output shows a secret', () => {
          const output = [runs.rerun.stdout, runs.rerun.stderr].join('\n');
          expect(output).not.toContain(scene.stub.sentinels.deviceCode);
          expect(output).not.toContain(scene.stub.sentinels.clientSecret);
        });
      });
    },
  );

  given('[case13] a record dir that other users may read', () => {
    const { scene, run } = useDeviceLoginScene({ slug: 'device-login-c13' });

    when('[t0] the first run', () => {
      const attempt = useBeforeAll(async () => {
        const dir = dirname(
          daoAwsSsoDeviceLogin.getOnePaths(scene.slot).record,
        );
        mkdirSync(dir, { recursive: true });
        chmodSync(dir, 0o755);
        const callsBefore = scene.stub.calls.length;
        const error = await getError(run({ answers: [] }));
        chmodSync(dir, 0o700);
        return { error, calls: scene.stub.calls.length - callsBefore };
      });

      then("it refuses the dir, as not this user's own", () => {
        expect(attempt.error).toBeInstanceOf(ConstraintError);
        expect(attempt.error.message).toContain(
          "the sso login dir is not this user's own",
        );
      });

      then('it asks aws naught, so no code is minted into that dir', () => {
        expect(attempt.calls).toEqual(0);
      });

      then('the refusal matches snapshot', () => {
        expect(
          asErrorSnapshotSafe({ error: attempt.error, dir: scene.dir }),
        ).toMatchSnapshot();
      });
    });
  });

  // .note = in one process, the first call reads and renames before its first await, so the second
  //         always meets a peer mid-redeem; case15 stages the rename that the second call loses
  given('[case14] a re-run while a peer redeems the approved code', () => {
    const { scene, run } = useDeviceLoginScene({ slug: 'device-login-c14' });

    when('[t0] both re-run at once, after the approval', () => {
      const race = useBeforeAll(async () => {
        await run({ answers: [] });
        await sleep(1_100);
        scene.stub.setTokenAnswers({ answers: [TOKEN_APPROVED] });
        const callsBefore = scene.stub.calls.length;
        // .note = one spy around both calls: a spy per call would restore out of order
        const spy = jest.spyOn(console, 'log').mockImplementation(() => {});
        const results = await Promise.all(
          Array.from([0, 1], () =>
            invokeAwsSsoDeviceLogin({
              profileName: PROFILE,
              slot: scene.slot,
              isLiveReader: false,
              timeout: { seconds: 30 },
              indent: '   │  ',
            }),
          ),
        ).finally(() => spy.mockRestore());
        const tokenAsks = scene.stub.calls
          .slice(callsBefore)
          .filter((each) => each.path === '/token').length;
        return { results, tokenAsks };
      });

      then('both end approved; the loser is never refused', () => {
        expect(Array.from(race.results, (result) => result.status)).toEqual([
          'approved',
          'approved',
        ]);
      });

      then('aws is asked for the token once, under the redeem claim', () => {
        expect(race.tokenAsks).toEqual(1);
      });

      then('the record is gone, and the token file is written', () => {
        expect(daoAwsSsoDeviceLogin.getOne(scene.slot).status).toEqual(
          'absent',
        );
        expect(existsSync(scene.tokenPath)).toEqual(true);
      });
    });
  });

  given(
    '[case15] a peer takes the redeem claim between this re-run read and its own claim',
    () => {
      const { scene, run } = useDeviceLoginScene({ slug: 'device-login-c15' });

      when('[t0] the re-run loses the rename, after the approval', () => {
        const race = useBeforeAll(async () => {
          await run({ answers: [] });
          await sleep(1_100);

          /**
           * .mock = daoAwsSsoDeviceLogin.findsertRedeemClaim, for one call
           * .why = two processes can both read the record before either renames it; in one
           *        process the first call always renames before the second reads. the spy runs
           *        the real claim as the peer, starts the peer's real redeem, then runs the real
           *        claim for this re-run, which loses. the files, the rename, and aws are real
           * .real = daoAwsSsoDeviceLogin.integration.test.ts case3 proves the rename itself
           */
          const claimReal = daoAwsSsoDeviceLogin.findsertRedeemClaim;
          const peer: { redeem: Promise<unknown> | null } = { redeem: null };
          const spyClaim = jest
            .spyOn(daoAwsSsoDeviceLogin, 'findsertRedeemClaim')
            .mockImplementationOnce((judged) => {
              const peerClaim = claimReal(judged);
              if (peerClaim)
                peer.redeem = setAwsSsoDeviceLoginRedeemed({
                  profileName: PROFILE,
                  slot: scene.slot,
                  claim: peerClaim.claim,
                  record: peerClaim.record,
                  tokenPath: scene.tokenPath,
                });
              return claimReal(judged);
            });
          try {
            const rerun = await run({ answers: [TOKEN_APPROVED] });
            await peer.redeem;
            return {
              rerun,
              claimLost: spyClaim.mock.results[0]?.value === null,
              isPeerStarted: peer.redeem !== null,
            };
          } finally {
            spyClaim.mockRestore();
          }
        });

        then('the peer took the claim, and this re-run lost it', () => {
          expect(race.isPeerStarted).toEqual(true);
          expect(race.claimLost).toEqual(true);
        });

        then('the re-run waits for the peer, and ends approved', () => {
          expect(race.rerun.result.status).toEqual('approved');
        });

        then('aws is asked for the token once, by the peer alone', () => {
          expect(race.rerun.calls).toEqual({ register: 0, start: 0, token: 1 });
        });

        then(
          'no file of the login is left, and the token file is written',
          () => {
            expect(daoAwsSsoDeviceLogin.getOne(scene.slot).status).toEqual(
              'absent',
            );
            expect(existsSync(scene.tokenPath)).toEqual(true);
          },
        );
      });
    },
  );

  given('[case16] aws cannot be reached on the first run', () => {
    const { scene, run } = useDeviceLoginScene({ slug: 'device-login-c16' });

    when('[t0] the first run asks to start a login', () => {
      const attempt = useBeforeAll(async () => {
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
        return { error };
      });

      then('it fails as a malfunction that names the re-run', () => {
        expect(attempt.error).toBeInstanceOf(MalfunctionError);
        expect(attempt.error.message).toContain(
          'could not be reached to start a device login',
        );
        expect(
          asErrorSnapshotSafe({ error: attempt.error, dir: scene.dir }),
        ).toMatchSnapshot();
      });

      then('the claim is dropped, so the next run starts clean', () => {
        expect(daoAwsSsoDeviceLogin.getOne(scene.slot).status).toEqual(
          'absent',
        );
        const { recordDir } = getFilesOfLogin({
          slot: scene.slot,
          tokenPath: scene.tokenPath,
        });
        expect(recordDir).toEqual([]);
      });
    });
  });

  given(
    '[case34] aws no longer knows the device code, as real aws answers it',
    () => {
      const { scene, run } = useDeviceLoginScene({ slug: 'device-login-c34' });

      when('[t0] a re-run meets the refusal', () => {
        const rerun = useBeforeAll(async () => {
          await run({ answers: [] });
          return run({ answers: ['forgotten'] });
        });

        then(
          'the code ends once, and a fresh one follows, never a repeat of the fault',
          () => {
            expect(rerun.result.status).toEqual('detached');
            expect(rerun.calls).toEqual({ register: 1, start: 1, token: 1 });
            expect(rerun.stdout).toContain(
              'aws no longer knows the prior code',
            );
          },
        );

        then('the prior device code is in no file', () => {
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
      });
    },
  );

  given('[case17] aws no longer knows the client of the code', () => {
    const { scene, run } = useDeviceLoginScene({ slug: 'device-login-c17' });

    when('[t0] a re-run meets the refusal', () => {
      const rerun = useBeforeAll(async () => {
        await run({ answers: [] });
        return run({ answers: ['unregistered'] });
      });

      then('a fresh registration and a fresh code follow', () => {
        expect(rerun.result.status).toEqual('detached');
        expect(rerun.calls).toEqual({ register: 1, start: 1, token: 1 });
      });

      then('it says why', () => {
        expect(rerun.stdout).toContain(
          'aws no longer knows the client of the prior code',
        );
      });

      then('the prior client secret is in no file', () => {
        const files = getFilesOfLogin({
          slot: scene.slot,
          tokenPath: scene.tokenPath,
        });
        expect(
          getNamesThatContain({
            files: [...files.recordDir, ...files.tokenDir],
            value: scene.stub.sentinels.clientSecret,
          }),
        ).toEqual([]);
      });
    });
  });

  given('[case18] an approved code whose token file cannot be written', () => {
    const { scene, run } = useDeviceLoginScene({ slug: 'device-login-c18' });

    when('[t0] the re-run after the approval', () => {
      const attempt = useBeforeAll(async () => {
        await run({ answers: [] });
        await sleep(1_100);
        const tokenDir = dirname(scene.tokenPath);
        mkdirSync(tokenDir, { recursive: true });
        chmodSync(tokenDir, 0o500);
        const error = await getError(run({ answers: [TOKEN_APPROVED] }));
        chmodSync(tokenDir, 0o700);
        return { error };
      });

      then(
        'it refuses with a ConstraintError that names the path and the fix',
        () => {
          expect(attempt.error).toBeInstanceOf(ConstraintError);
          expect(attempt.error.message).toContain(
            'its token file could not be written',
          );
          expect(attempt.error.message).toContain(scene.tokenPath);
          expect(
            asErrorSnapshotSafe({ error: attempt.error, dir: scene.dir }),
          ).toMatchSnapshot();
        },
      );

      then(
        'the record and its secret are dropped, since the code is used',
        () => {
          expect(daoAwsSsoDeviceLogin.getOne(scene.slot).status).toEqual(
            'absent',
          );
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
        },
      );

      then('the error never shows the token aws returned', () => {
        expect(JSON.stringify(attempt.error)).not.toContain(
          'stub-access-token-sentinel',
        );
        expect(attempt.error.message).not.toContain(
          'stub-access-token-sentinel',
        );
      });
    });
  });

  given(
    '[case19] a record dir made unsound after the slot claim, before the record write',
    () => {
      const { scene } = useDeviceLoginScene({ slug: 'device-login-c19' });

      when('[t0] the start asks aws, then writes the record', () => {
        const attempt = useBeforeAll(async () => {
          const dir = dirname(
            daoAwsSsoDeviceLogin.getOnePaths(scene.slot).record,
          );
          const claimed = daoAwsSsoDeviceLogin.findsertClaim(scene.slot);
          if (!claimed.claimed)
            throw new MalfunctionError('the slot claim was not taken', {
              slot: scene.slot,
              hint: 'the scene should start with a free slot',
            });
          chmodSync(dir, 0o755);
          const callsBefore = scene.stub.calls.length;
          const error = await getError(
            setAwsSsoDeviceLoginStarted({
              profileName: PROFILE,
              slot: scene.slot,
              claim: claimed.claim,
              session: {
                startUrl: START_URL,
                region: 'us-east-1',
                sessionName: SESSION,
                scopes: ['sso:account:access'],
              },
            }),
          );
          chmodSync(dir, 0o700);
          return { error, calls: scene.stub.calls.length - callsBefore };
        });

        then(
          "it refuses the dir as this box's fault, never as a refusal of aws",
          () => {
            expect(attempt.error).toBeInstanceOf(ConstraintError);
            expect(attempt.error.message).toContain(
              "the sso login dir is not this user's own",
            );
            expect(attempt.error.message).not.toContain('aws sso refused');
            expect(
              asErrorSnapshotSafe({ error: attempt.error, dir: scene.dir }),
            ).toMatchSnapshot();
          },
        );

        then('the two asks were made, and no file of the login is left', () => {
          expect(attempt.calls).toEqual(2);
          expect(daoAwsSsoDeviceLogin.getOne(scene.slot).status).toEqual(
            'absent',
          );
          const files = getFilesOfLogin({
            slot: scene.slot,
            tokenPath: scene.tokenPath,
          });
          expect(
            getNamesThatContain({
              files: files.recordDir,
              value: scene.stub.sentinels.deviceCode,
            }),
          ).toEqual([]);
        });
      });
    },
  );

  given('[case20] a live reader whose bound passes before the approval', () => {
    const { scene, run } = useDeviceLoginScene({ slug: 'device-login-c20' });

    when('[t0] it waits two seconds, and the sponsor never approves', () => {
      const live = useBeforeAll(async () =>
        run({
          isLiveReader: true,
          timeout: { seconds: 2 },
          answers: ['unapproved', 'unapproved', 'unapproved', 'unapproved'],
        }),
      );

      then('it ends timed out, and names the last good minute', () => {
        expect(live.result.status).toEqual('timedout');
        expect(live.result.lastGoodAt).not.toEqual(null);
      });

      then(
        'the record stays, so a re-run may still redeem the same code',
        () => {
          expect(daoAwsSsoDeviceLogin.getOne(scene.slot).status).toEqual(
            'found',
          );
          expect(live.calls.start).toEqual(1);
        },
      );

      then('it says not yet approved, under the one code it showed', () => {
        expect(live.stdout).toContain(scene.stub.sentinels.userCode);
        expect(live.stdout.endsWith('└─ ✋ not yet approved')).toEqual(true);
      });

      then('stdout matches snapshot', () => {
        expect(
          live.stdout
            .replace(/within (?:\d+m )?\d+s$/gm, 'within __TIME_LEFT__')
            .replace(/\(this box\), .*$/gm, '(this box), __AGE__')
            .split(hostname())
            .join('__HOSTNAME__'),
        ).toMatchSnapshot();
      });
    });
  });

  given(
    '[case27] a live reader whose bound passes after the last good minute',
    () => {
      // a code that dies in 100s is past its last good minute from the start
      const { run } = useDeviceLoginScene({
        slug: 'device-login-c27',
        expiresIn: { seconds: 100 },
      });

      when('[t0] it waits two seconds, and the sponsor never approves', () => {
        then(
          'it ends timed out, and names no code nor minute a re-run cannot redeem',
          async () => {
            const live = await run({
              isLiveReader: true,
              timeout: { seconds: 2 },
              answers: ['unapproved', 'unapproved', 'unapproved', 'unapproved'],
            });
            expect(live.result).toEqual({
              status: 'timedout',
              lastGoodAt: null,
              userCode: null,
            });
          },
        );
      });
    },
  );

  given('[case28] aws refuses to start the login', () => {
    const { scene, run } = useDeviceLoginScene({ slug: 'device-login-c28' });

    when(
      '[t0] the first run asks to start, and aws rejects the start url',
      () => {
        const attempt = useBeforeAll(async () => {
          scene.stub.setAskAnswers({ register: 'ok', start: 'refused' });
          const error = await getError(run({ answers: [] }));
          scene.stub.setAskAnswers({ register: 'ok', start: 'ok' });
          return { error };
        });

        then('it refuses as a constraint that names what to check', () => {
          expect(attempt.error).toBeInstanceOf(ConstraintError);
          expect(attempt.error.message).toContain(
            'aws sso refused to start a device login',
          );
          expect(attempt.error.message).toContain('sso_start_url');
          expect(
            asErrorSnapshotSafe({ error: attempt.error, dir: scene.dir }),
          ).toMatchSnapshot();
        });

        then('the claim is dropped, so the next run starts clean', () => {
          expect(daoAwsSsoDeviceLogin.getOne(scene.slot).status).toEqual(
            'absent',
          );
        });
      },
    );
  });

  given('[case29] aws answers the register ask with no client', () => {
    const { scene, run } = useDeviceLoginScene({ slug: 'device-login-c29' });

    when('[t0] the first run asks to start', () => {
      const attempt = useBeforeAll(async () => {
        scene.stub.setAskAnswers({ register: 'empty', start: 'ok' });
        const error = await getError(run({ answers: [] }));
        scene.stub.setAskAnswers({ register: 'ok', start: 'ok' });
        return { error };
      });

      then(
        'it fails as the malfunction the sdk guard names, never as a refusal',
        () => {
          expect(attempt.error).toBeInstanceOf(MalfunctionError);
          expect(attempt.error.message).toContain(
            'sso-oidc RegisterClient answered with no client',
          );
          expect(attempt.error.message).not.toContain('refused');
          expect(
            asErrorSnapshotSafe({ error: attempt.error, dir: scene.dir }),
          ).toMatchSnapshot();
        },
      );

      then('the claim is dropped', () => {
        expect(daoAwsSsoDeviceLogin.getOne(scene.slot).status).toEqual(
          'absent',
        );
      });
    });
  });

  given('[case30] a record dir this user may not write', () => {
    const { scene } = useDeviceLoginScene({ slug: 'device-login-c30' });

    when('[t0] the start asks aws, then writes the record', () => {
      const attempt = useBeforeAll(async () => {
        const dir = dirname(
          daoAwsSsoDeviceLogin.getOnePaths(scene.slot).record,
        );
        const claimed = daoAwsSsoDeviceLogin.findsertClaim(scene.slot);
        if (!claimed.claimed)
          throw new MalfunctionError('the slot claim was not taken', {
            slot: scene.slot,
            hint: 'the scene should start with a free slot',
          });
        // owner-only, so the dir guard passes; read-only, so the write fails on its errno
        chmodSync(dir, 0o500);
        const error = await getError(
          setAwsSsoDeviceLoginStarted({
            profileName: PROFILE,
            slot: scene.slot,
            claim: claimed.claim,
            session: {
              startUrl: START_URL,
              region: 'us-east-1',
              sessionName: SESSION,
              scopes: ['sso:account:access'],
            },
          }),
        );
        chmodSync(dir, 0o700);
        return { error };
      });

      then(
        'it fails as a malfunction that names the path and the errno',
        () => {
          expect(attempt.error).toBeInstanceOf(MalfunctionError);
          expect(attempt.error.message).toContain(
            'the device login record could not be written',
          );
          expect(attempt.error.message).toContain('EACCES');
          expect(
            asErrorSnapshotSafe({ error: attempt.error, dir: scene.dir }),
          ).toMatchSnapshot();
        },
      );

      then('the device code is in no file', () => {
        const files = getFilesOfLogin({
          slot: scene.slot,
          tokenPath: scene.tokenPath,
        });
        expect(
          getNamesThatContain({
            files: files.recordDir,
            value: scene.stub.sentinels.deviceCode,
          }),
        ).toEqual([]);
      });
    });
  });

  given(
    '[case31] a re-run meets an answer the outcome cast does not know',
    () => {
      const { scene, run } = useDeviceLoginScene({ slug: 'device-login-c31' });

      when('[t0] aws answers the redeem with an unknown error', () => {
        const attempt = useBeforeAll(async () => {
          await run({ answers: [] });
          await sleep(1_100);
          const error = await getError(run({ answers: ['uncast'] }));
          return { error };
        });

        then('the error surfaces as aws threw it, never cast', () => {
          expect(attempt.error.name).toEqual('StubUnknownException');
          expect(
            asErrorSnapshotSafe({ error: attempt.error, dir: scene.dir }),
          ).toMatchSnapshot();
        });

        then(
          'the record returns to the slot, so a re-run may still redeem',
          () => {
            expect(daoAwsSsoDeviceLogin.getOne(scene.slot).status).toEqual(
              'found',
            );
          },
        );
      });
    },
  );

  const REFUSALS = [
    {
      answer: 'scoped',
      slug: 'device-login-c35a',
      errorClass: ConstraintError,
      message: 'aws sso refused the scopes of the device login',
      hint: 'sso_registration_scopes',
    },
    {
      answer: 'malformed',
      slug: 'device-login-c35b',
      errorClass: MalfunctionError,
      message: 'aws sso refused the redeem as malformed',
      hint: 'report it as a keyrack defect',
    },
  ] as const;

  REFUSALS.forEach((refusal) =>
    given(
      `[case35] a re-run meets a refusal no re-run of the code can cure, ${refusal.answer}`,
      () => {
        const { scene, run } = useDeviceLoginScene({ slug: refusal.slug });

        when(`[t0] aws answers the redeem ${refusal.answer}`, () => {
          const attempt = useBeforeAll(async () => {
            await run({ answers: [] });
            await sleep(1_100);
            const error = await getError(run({ answers: [refusal.answer] }));
            return { error };
          });

          then('it fails as a classified error that names the fix', () => {
            expect(attempt.error).toBeInstanceOf(refusal.errorClass);
            expect(attempt.error.message).toContain(refusal.message);
            expect(attempt.error.message).toContain(refusal.hint);
            expect(
              asErrorSnapshotSafe({ error: attempt.error, dir: scene.dir }),
            ).toMatchSnapshot();
          });

          then(
            'the code is dropped with its secret, so a re-run starts fresh',
            () => {
              expect(daoAwsSsoDeviceLogin.getOne(scene.slot).status).toEqual(
                'absent',
              );
              const files = getFilesOfLogin({
                slot: scene.slot,
                tokenPath: scene.tokenPath,
              });
              expect(
                getNamesThatContain({
                  files: files.recordDir,
                  value: scene.stub.sentinels.deviceCode,
                }),
              ).toEqual([]);
            },
          );
        });
      },
    ),
  );

  given('[case32] aws throttles the start of the login', () => {
    const { scene, run } = useDeviceLoginScene({ slug: 'device-login-c32' });

    when(
      '[t0] the first run asks to start, and aws asks it to slow down',
      () => {
        const attempt = useBeforeAll(async () => {
          scene.stub.setAskAnswers({ register: 'ok', start: 'throttled' });
          const error = await getError(run({ answers: [] }));
          scene.stub.setAskAnswers({ register: 'ok', start: 'ok' });
          return { error };
        });

        then(
          'it fails as a malfunction a re-run may cure, never as a fault of the profile',
          () => {
            expect(attempt.error).toBeInstanceOf(MalfunctionError);
            expect(attempt.error.message).toContain(
              'aws sso throttled the start of a device login',
            );
            expect(attempt.error.message).not.toContain('sso_start_url');
            expect(
              asErrorSnapshotSafe({ error: attempt.error, dir: scene.dir }),
            ).toMatchSnapshot();
          },
        );

        then('the claim is dropped, so the next run starts clean', () => {
          expect(daoAwsSsoDeviceLogin.getOne(scene.slot).status).toEqual(
            'absent',
          );
        });
      },
    );
  });

  given('[case33] aws answers the start with a fault no cast knows', () => {
    const { scene, run } = useDeviceLoginScene({ slug: 'device-login-c33' });

    when('[t0] the first run asks to start', () => {
      const attempt = useBeforeAll(async () => {
        scene.stub.setAskAnswers({ register: 'ok', start: 'uncast' });
        const error = await getError(run({ answers: [] }));
        scene.stub.setAskAnswers({ register: 'ok', start: 'ok' });
        return { error };
      });

      then(
        'the error surfaces as aws threw it, never cast as a refusal',
        () => {
          expect(attempt.error.name).toEqual('StubUnknownException');
          expect(attempt.error).not.toBeInstanceOf(ConstraintError);
          expect(
            asErrorSnapshotSafe({ error: attempt.error, dir: scene.dir }),
          ).toMatchSnapshot();
        },
      );

      then('the claim is dropped', () => {
        expect(daoAwsSsoDeviceLogin.getOne(scene.slot).status).toEqual(
          'absent',
        );
      });
    });
  });

  given('[case21] a start claim whose owner died before it asked aws', () => {
    const { scene, run } = useDeviceLoginScene({ slug: 'device-login-c21' });

    when('[t0] a run past the stale bound', () => {
      const rerun = useBeforeAll(async () => {
        // the killed run: it claimed the slot to start, then died before it asked aws
        daoAwsSsoLoginInflight.findsertDir();
        const { claimed } = daoAwsSsoDeviceLogin.findsertClaim(scene.slot);

        /**
         * .mock = Date.now, pushed past the stale bound
         * .why = a claim's age is its mtime, which no call can set back; a real wait would cost
         *        AWS_SSO_DEVICE_CLAIM_STALE_MS (60s) per run. the file and aws are real
         * .real = isAwsSsoDeviceClaimStale.test.ts proves the bound itself
         */
        const nowReal = Date.now.bind(Date);
        const spyNow = jest
          .spyOn(Date, 'now')
          .mockImplementation(
            () => nowReal() + AWS_SSO_DEVICE_CLAIM_STALE_MS + 1_000,
          );
        try {
          return { claimed, ...(await run({ answers: [] })) };
        } finally {
          spyNow.mockRestore();
        }
      });

      then('the stale claim is cleared, and a fresh login starts', () => {
        expect(rerun.claimed).toEqual(true);
        expect(rerun.result.status).toEqual('detached');
        expect(rerun.calls).toEqual({ register: 1, start: 1, token: 0 });
        expect(rerun.stdout).toContain(scene.stub.sentinels.userCode);
      });
    });
  });

  given(
    '[case36] a start claim a killed run left 45s ago, that goes stale mid-wait',
    () => {
      const { scene, run } = useDeviceLoginScene({ slug: 'device-login-c36' });

      when('[t0] a run meets the claim, waits, and outlasts it', () => {
        const rerun = useBeforeAll(async () => {
          // the killed run: it claimed the slot to start, then died before it asked aws
          daoAwsSsoLoginInflight.findsertDir();
          const { claimed } = daoAwsSsoDeviceLogin.findsertClaim(scene.slot);

          /**
           * .mock = Date.now: 45s past the claim for the first pass, then past the stale bound
           * .why = a claim's age is its mtime, which no call can set back; a real wait would cost
           *        AWS_SSO_DEVICE_CLAIM_STALE_MS (60s) per run. the claim file and aws are real
           * .real = case21 proves a real stale claim is cleared; this proves the wait says so first
           */
          const nowReal = Date.now.bind(Date);
          const switchAt = nowReal() + 500;
          const spyNow = jest
            .spyOn(Date, 'now')
            .mockImplementation(() =>
              nowReal() < switchAt
                ? nowReal() + 45_000
                : nowReal() + AWS_SSO_DEVICE_CLAIM_STALE_MS + 1_000,
            );
          try {
            return { claimed, ...(await run({ answers: [] })) };
          } finally {
            spyNow.mockRestore();
          }
        });

        then(
          'it says it waits on the claim, once, with the seconds left of the bound',
          () => {
            expect(rerun.claimed).toEqual(true);
            const lines = rerun.stdout
              .split('\n')
              .filter((line) => line.includes("waits on a peer's claim"));
            expect(lines).toHaveLength(1);
            expect(lines[0]).toContain(
              `to start a login, ${AWS_SSO_DEVICE_CLAIM_STALE_MS / 1000 - 45}s left at most`,
            );
          },
        );

        then(
          'once the claim is stale, it is cleared, and a fresh login starts',
          () => {
            expect(rerun.result.status).toEqual('detached');
            expect(rerun.calls).toEqual({ register: 1, start: 1, token: 0 });
            expect(rerun.stdout).toContain(scene.stub.sentinels.userCode);
          },
        );

        then('stdout matches snapshot', () => {
          expect(
            rerun.stdout
              .replace(/within (?:\d+m )?\d+s$/gm, 'within __TIME_LEFT__')
              .replace(/\(this box\), .*$/gm, '(this box), __AGE__')
              .split(hostname())
              .join('__HOSTNAME__'),
          ).toMatchSnapshot();
        });
      });
    },
  );

  given('[case37] a re-run three minutes after the code was asked for', () => {
    const { scene, run } = useDeviceLoginScene({ slug: 'device-login-c37' });

    when('[t0] the sponsor has not approved yet', () => {
      const rerun = useBeforeAll(async () => {
        await run({ answers: [] });

        /**
         * .mock = Date.now, pushed three minutes on
         * .why = the frame a sponsor or robot sees on an early re-run names the age of the code and
         *        the time left; a real wait of three minutes per run is no test. the files and aws
         *        are real
         * .real = asAwsSsoDeviceLeft.test.ts and the age transformer prove each count alone
         */
        const nowReal = Date.now.bind(Date);
        const spyNow = jest
          .spyOn(Date, 'now')
          .mockImplementation(() => nowReal() + 3 * 60_000);
        try {
          return await run({ answers: ['unapproved'] });
        } finally {
          spyNow.mockRestore();
        }
      });

      then('it names the code 3m old, with 7m left', () => {
        expect(rerun.result.status).toEqual('detached');
        expect(rerun.stdout).toContain('(this box), 3m ago');
        expect(rerun.stdout).toContain('within 7m');
      });

      then('stdout matches snapshot', () => {
        expect(
          rerun.stdout.split(hostname()).join('__HOSTNAME__'),
        ).toMatchSnapshot();
      });
    });
  });

  given(
    '[case38] a dead record beside a peer redeem claim: the run drops the one, then waits on the other',
    () => {
      const { scene, run } = useDeviceLoginScene({ slug: 'device-login-c38' });

      when('[t0] one run meets both, in that order', () => {
        const rerun = useBeforeAll(async () => {
          // a peer claimed the redeem of the live record, and the slot then got a code that died
          await run({ answers: [] });
          const claim = findsertRedeemClaimOfSlot({ slot: scene.slot });
          if (!claim)
            throw new MalfunctionError('the redeem claim was not taken', {
              slot: scene.slot,
              hint: 'the first run should leave a record to claim; check its answers',
            });
          setAwsSsoDeviceSlotFile({
            slot: scene.slot,
            at: 'record',
            record: {
              ...claim.record,
              userCode: 'DEAD-CODE',
              deviceCode: 'dead-code',
              expiresAt: asIsoTimeStamp('2020-01-01T00:00:00.000Z'),
            },
          });

          /**
           * .mock = Date.now: real for the first passes, then past the stale bound of the claim
           * .why = a claim's age is its ctime, which no call can set back; a real wait would cost
           *        AWS_SSO_DEVICE_CLAIM_STALE_MS (60s) per run. the files and aws are real
           * .real = case36 proves the wait line alone; this proves the order of two events
           */
          const nowReal = Date.now.bind(Date);
          const switchAt = nowReal() + 500;
          const spyNow = jest
            .spyOn(Date, 'now')
            .mockImplementation(() =>
              nowReal() < switchAt
                ? nowReal()
                : nowReal() + AWS_SSO_DEVICE_CLAIM_STALE_MS + 1_000,
            );
          try {
            return await run({ answers: [] });
          } finally {
            spyNow.mockRestore();
          }
        });

        then(
          'it says the dead code ended before it says it waits on the claim',
          () => {
            const lines = rerun.stdout.split('\n');
            const endedAt = lines.findIndex((line) =>
              line.includes('the prior code expired'),
            );
            const waitAt = lines.findIndex((line) =>
              line.includes("waits on a peer's claim to redeem its code"),
            );
            expect(endedAt).toBeGreaterThanOrEqual(0);
            expect(waitAt).toBeGreaterThan(endedAt);
          },
        );

        then('once the claim is stale, a fresh login starts', () => {
          expect(rerun.result.status).toEqual('detached');
          expect(rerun.stdout).toContain(scene.stub.sentinels.userCode);
        });

        then('stdout matches snapshot', () => {
          expect(
            rerun.stdout
              .replace(/within (?:\d+m )?\d+s$/gm, 'within __TIME_LEFT__')
              .replace(/\(this box\), .*$/gm, '(this box), __AGE__')
              .replace(/, \d+s left at most/g, ', __SECONDS__s left at most')
              .split(hostname())
              .join('__HOSTNAME__'),
          ).toMatchSnapshot();
        });
      });
    },
  );

  given('[case22] a slot a live peer keeps claimed past the slot wait', () => {
    const { scene, run } = useDeviceLoginScene({ slug: 'device-login-c22' });

    when('[t0] a run waits for the slot', () => {
      const attempt = useBeforeAll(async () => {
        /**
         * .mock = daoAwsSsoDeviceLogin.getOne, as a peer's fresh start claim; and Date.now, stepped
         * .why = a peer that keeps its claim fresh for a minute or more cannot be staged in one
         *        process; the spy reads as that peer's claim on every pass, and the clock steps 20s
         *        per read so the slot wait passes in a few passes, not a real minute
         * .real = case21 proves a real claim file is read and cleared once stale
         */
        const nowReal = Date.now.bind(Date);
        const step = { count: 0 };
        const spyNow = jest.spyOn(Date, 'now').mockImplementation(() => {
          step.count += 1;
          return nowReal() + step.count * 20_000;
        });
        const spyGetOne = jest
          .spyOn(daoAwsSsoDeviceLogin, 'getOne')
          .mockImplementation(() => ({
            status: 'claimed',
            writtenAt: asIsoTimeStamp(new Date(Date.now())),
            stamp: { ino: 1, mtimeMs: Date.now(), hash: 'peer' },
          }));
        const callsBefore = scene.stub.calls.length;
        try {
          const error = await getError(run({ answers: [] }));
          return { error, calls: scene.stub.calls.length - callsBefore };
        } finally {
          spyNow.mockRestore();
          spyGetOne.mockRestore();
        }
      });

      then('it refuses as a constraint, and asks aws naught', () => {
        expect(attempt.error).toBeInstanceOf(ConstraintError);
        expect(attempt.error.message).toContain(
          'another sso login owns the slot for this sso session',
        );
        expect(attempt.calls).toEqual(0);
      });

      then('it names both files to remove, if no keyrack process runs', () => {
        const paths = daoAwsSsoDeviceLogin.getOnePaths(scene.slot);
        expect(attempt.error.message).toContain(
          `delete its record and its redeem claim: ${paths.record} and ${paths.redeem}`,
        );
      });

      then('the refusal matches snapshot', () => {
        expect(
          asErrorSnapshotSafe({ error: attempt.error, dir: scene.dir }),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case23] a profile with no sso session in the config', () => {
    const { scene } = useDeviceLoginScene({ slug: 'device-login-c23' });

    when('[t0] a device-code login is asked of it', () => {
      const attempt = useBeforeAll(async () => {
        const callsBefore = scene.stub.calls.length;
        const error = await getError(
          invokeAwsSsoDeviceLogin({
            profileName: 'acme.static',
            slot: getOneAwsSsoLoginSlot({
              profileName: 'acme.static',
              configFile: scene.slot.configFile,
            }),
            isLiveReader: false,
            timeout: { seconds: 30 },
            indent: '   │  ',
          }),
        );
        return { error, calls: scene.stub.calls.length - callsBefore };
      });

      then(
        'it refuses as a constraint that names how to make it an sso profile',
        () => {
          expect(attempt.error).toBeInstanceOf(ConstraintError);
          expect(attempt.error.message).toContain(
            'aws profile is not an sso profile; a device-code login needs one',
          );
          expect(attempt.error.message).toContain('[profile acme.static]');
        },
      );

      then('it asks aws naught', () => {
        expect(attempt.calls).toEqual(0);
      });

      then('the refusal matches snapshot', () => {
        expect(
          asErrorSnapshotSafe({ error: attempt.error, dir: scene.dir }),
        ).toMatchSnapshot();
      });
    });
  });
});
