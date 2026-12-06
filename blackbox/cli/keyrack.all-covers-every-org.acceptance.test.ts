import { given, then, useBeforeAll, when } from 'test-fns';

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { envIsolated } from '@/blackbox/.test/infra/envIsolated';
import { genTestTempRepo } from '@/blackbox/.test/infra/genTestTempRepo';
import {
  asSnapshotSafe,
  invokeRhachetCliBinary,
} from '@/blackbox/.test/infra/invokeRhachetCliBinary';

/**
 * .what = the cli-grain clamp for `an @all key covers an <org> demand, for every org`
 * .why = the repro of ehmpathy/rhachet#913 and #916, end to end: a repo declares a key under its
 *        own org, the host holds it only under `@all`, and `source --strict` must export it. the
 *        unit clamp proves the probe list; this proves every reader on the path — unlock, the
 *        daemon store, the grant acceptance, the env filter, and the strict gate — walks it
 *
 * .note = each given builds its own repo and uses it as HOME, so each runs against its own
 *         daemon. a shared daemon would let one given's grant answer another's demand
 * .note = the key names are unique to this file. the spawn env merges `process.env`, so a common
 *         name a developer exports would answer from the env var and mask a daemon miss
 */
const KEY = '__TEST_ALL_COVERS_EVERY_ORG__';

/**
 * .what = a fresh repo whose manifest demands KEY under org `testorg`, at env test
 * .why = the demand is a real org's, so only an `@all` key the host holds can answer it
 */
const genRepoThatDemandsKey = async () => {
  const repo = await genTestTempRepo({ fixture: 'with-keyrack-manifest' });
  writeFileSync(
    join(repo.path, '.agent', 'keyrack.yml'),
    `org: testorg

env.test:
  - ${KEY}
`,
  );
  return repo;
};

/**
 * .what = the env each call in one given shares: its own home, and so its own daemon
 * .why = a grant one given unlocks must never answer another given's demand
 * .note = the daemon socket name is keyed per home, so a fresh home is a fresh daemon. a
 *         per-repo `XDG_RUNTIME_DIR` is not owed, and one the test does not create leaves the
 *         daemon no dir to bind its socket in
 */
const asEnvOfRepo = (input: { path: string }) => envIsolated(input.path);

/**
 * .what = set one key, under the org and env given, into the os.direct vault of a repo's host
 * .why = each given seeds the host through the published cli, as an operator would
 */
const setKeyIntoVault = (input: {
  repo: { path: string };
  org: string;
  env: string;
  key: string;
  value: string;
}) =>
  invokeRhachetCliBinary({
    args: [
      'keyrack',
      'set',
      '--key',
      input.key,
      '--env',
      input.env,
      '--org',
      input.org,
      '--mech',
      'PERMANENT_VIA_REPLICA',
      '--vault',
      'os.direct',
      '--json',
    ],
    cwd: input.repo.path,
    env: asEnvOfRepo(input.repo),
    stdin: `${input.value}\n`,
  });

/**
 * .what = unlock the repo's own demands, then source them under --strict
 * .why = the two steps the wish's done-when names, in the order #439 runs them
 */
const unlockThenSourceStrict = (input: { repo: { path: string } }) => {
  const unlock = invokeRhachetCliBinary({
    args: ['keyrack', 'unlock', '--env', 'test'],
    cwd: input.repo.path,
    env: asEnvOfRepo(input.repo),
    logOnError: false,
  });
  const source = invokeRhachetCliBinary({
    args: ['keyrack', 'source', '--env', 'test', '--strict'],
    cwd: input.repo.path,
    env: asEnvOfRepo(input.repo),
    logOnError: false,
  });
  return { unlock, source };
};

describe('keyrack @all covers every org', () => {
  given(
    '[case1] the host holds the key ONLY under @all, at the same env',
    () => {
      const scene = useBeforeAll(async () => {
        const repo = await genRepoThatDemandsKey();
        const set = setKeyIntoVault({
          repo,
          org: '@all',
          env: 'test',
          key: KEY,
          value: 'value-from-all-test',
        });
        const swept = unlockThenSourceStrict({ repo });
        // .why = the keyed source resolves one demand through `getOneKeyrackGrantByKey`, a second
        //        entry point beside the sweep; it must reach the same `@all` grant
        const sourceKeyed = invokeRhachetCliBinary({
          args: ['keyrack', 'source', '--key', KEY, '--env', 'test'],
          cwd: repo.path,
          env: asEnvOfRepo(repo),
          logOnError: false,
        });
        // .why = the human aha of the wish: `get` names the slug that served the demand, so a
        //        reader sees whose key answers without a search. `--org @all` is the narrow that
        //        once came back empty by construction, and now returns the `@all` answer
        const getHuman = invokeRhachetCliBinary({
          args: ['keyrack', 'get', '--for', 'repo', '--env', 'test'],
          cwd: repo.path,
          env: asEnvOfRepo(repo),
          logOnError: false,
        });
        const getOrgAll = invokeRhachetCliBinary({
          args: [
            'keyrack',
            'get',
            '--for',
            'repo',
            '--env',
            'test',
            '--org',
            '@all',
          ],
          cwd: repo.path,
          env: asEnvOfRepo(repo),
          logOnError: false,
        });
        return { repo, set, ...swept, sourceKeyed, getHuman, getOrgAll };
      });

      then('the @all key is set — the seed holds before it is read', () => {
        expect(scene.set.status).toEqual(0);
      });

      when('[t0] the repo unlocks its own demands', () => {
        // .note = stderr rides in the assert so a failure names its cause; it is not pinned empty,
        //         since the first call against a cold home spawns the daemon and says so there
        then('the unlock finds the @all key and exits 0', () => {
          expect({
            status: scene.unlock.status,
            stderr: scene.unlock.stderr,
          }).toMatchObject({ status: 0 });
          expect(scene.unlock.stdout).toContain(`@all.test.${KEY}`);
        });

        then('the unlock render a human reads is snapped', () => {
          // .note = the `expires in` leaf is a countdown from the unlock instant, so the snapshot
          //         masks it: a render a minute later must not read as drift
          expect(
            asSnapshotSafe(scene.unlock.stdout).replace(
              /expires in: \d+m/g,
              'expires in: <minutes>m',
            ),
          ).toMatchSnapshot();
        });
      });

      when('[t1] the repo sources its demands under --strict', () => {
        then('the strict gate passes', () => {
          expect({
            status: scene.source.status,
            stderr: scene.source.stderr,
          }).toEqual({ status: 0, stderr: '' });
        });

        then('the @all value is exported under the bare key name', () => {
          expect(scene.source.stdout).toContain(`export ${KEY}=`);
          expect(scene.source.stdout).toContain('value-from-all-test');
        });

        then('the export a shell evals is snapped', () => {
          expect(asSnapshotSafe(scene.source.stdout)).toMatchSnapshot();
        });
      });

      when('[t2] the repo sources the one key by name', () => {
        then('the keyed source exports the @all value too', () => {
          expect({
            status: scene.sourceKeyed.status,
            stderr: scene.sourceKeyed.stderr,
          }).toEqual({ status: 0, stderr: '' });
          expect(scene.sourceKeyed.stdout).toContain(`export ${KEY}=`);
          expect(scene.sourceKeyed.stdout).toContain('value-from-all-test');
        });

        then('the keyed export is snapped', () => {
          expect(asSnapshotSafe(scene.sourceKeyed.stdout)).toMatchSnapshot();
        });
      });

      when('[t3] a human reads the grant with `get`', () => {
        then('the render names the @all slug that served the demand', () => {
          expect(scene.getHuman.status).toEqual(0);
          expect(scene.getHuman.stdout).toContain(`@all.test.${KEY}`);
          expect(scene.getHuman.stderr).toEqual('');
        });

        then('the render a human reads is snapped, countdown masked', () => {
          expect(
            asSnapshotSafe(scene.getHuman.stdout).replace(
              /expires in: \d+m/g,
              'expires in: <minutes>m',
            ),
          ).toMatchSnapshot();
        });
      });

      when('[t4] the sweep narrows to --org @all', () => {
        then('the @all answer is returned, and no empty-sweep notice appears', () => {
          expect(scene.getOrgAll.status).toEqual(0);
          expect(scene.getOrgAll.stdout).toContain(`@all.test.${KEY}`);
          expect(scene.getOrgAll.stderr).toEqual('');
        });

        then('the narrowed render is snapped, countdown masked', () => {
          expect(
            asSnapshotSafe(scene.getOrgAll.stdout).replace(
              /expires in: \d+m/g,
              'expires in: <minutes>m',
            ),
          ).toMatchSnapshot();
        });
      });
    },
  );

  given('[case2] the host holds the key ONLY under @all, at env=all', () => {
    const scene = useBeforeAll(async () => {
      const repo = await genRepoThatDemandsKey();
      const set = setKeyIntoVault({
        repo,
        org: '@all',
        env: 'all',
        key: KEY,
        value: 'value-from-all-all',
      });
      return { repo, set, ...unlockThenSourceStrict({ repo }) };
    });

    then('the @all.all key is set', () => {
      expect(scene.set.status).toEqual(0);
    });

    when('[t0] the repo sources its demands under --strict', () => {
      then('the unlock and the strict gate both pass', () => {
        expect({
          unlock: scene.unlock.status,
          source: scene.source.status,
          stderr: scene.source.stderr,
        }).toEqual({ unlock: 0, source: 0, stderr: '' });
      });

      then('the @all.all value is exported — shot 4 answers', () => {
        expect(scene.source.stdout).toContain('value-from-all-all');
      });

      then('the export is snapped', () => {
        expect(asSnapshotSafe(scene.source.stdout)).toMatchSnapshot();
      });

      then('the unlock render of the fourth shot is snapped, countdown masked', () => {
        expect(
          asSnapshotSafe(scene.unlock.stdout).replace(
            /expires in: \d+m/g,
            'expires in: <minutes>m',
          ),
        ).toMatchSnapshot();
      });
    });
  });

  given(
    '[case3] the host holds the key under BOTH the repo org and @all',
    () => {
      const scene = useBeforeAll(async () => {
        const repo = await genRepoThatDemandsKey();
        const sets = [
          setKeyIntoVault({
            repo,
            org: '@all',
            env: 'test',
            key: KEY,
            value: 'value-from-all-test',
          }),
          setKeyIntoVault({
            repo,
            org: 'testorg',
            env: 'test',
            key: KEY,
            value: 'value-from-testorg-test',
          }),
        ];
        const swept = unlockThenSourceStrict({ repo });
        const getHuman = invokeRhachetCliBinary({
          args: ['keyrack', 'get', '--for', 'repo', '--env', 'test'],
          cwd: repo.path,
          env: asEnvOfRepo(repo),
          logOnError: false,
        });
        return { repo, sets, ...swept, getHuman };
      });

      then('both keys are set', () => {
        expect(scene.sets.map((set) => set.status)).toEqual([0, 0]);
      });

      when('[t0] the repo sources its demands under --strict', () => {
        then('the strict gate passes, with no stray stderr', () => {
          expect({
            status: scene.source.status,
            stderr: scene.source.stderr,
          }).toEqual({ status: 0, stderr: '' });
        });

        then('the exact org key wins — shot 1 outranks shot 3', () => {
          expect(scene.source.stdout).toContain('value-from-testorg-test');
          expect(scene.source.stdout).not.toContain('value-from-all-test');
        });

        then('the export is snapped', () => {
          expect(asSnapshotSafe(scene.source.stdout)).toMatchSnapshot();
        });
      });

      when('[t1] a human reads the grant with `get`', () => {
        then('the render names the exact org slug, never the @all one', () => {
          expect(scene.getHuman.status).toEqual(0);
          expect(scene.getHuman.stdout).toContain(`testorg.test.${KEY}`);
          expect(scene.getHuman.stdout).not.toContain(`@all.test.${KEY}`);
          expect(scene.getHuman.stderr).toEqual('');
        });

        then('the render a human reads is snapped, countdown masked', () => {
          expect(
            asSnapshotSafe(scene.getHuman.stdout).replace(
              /expires in: \d+m/g,
              'expires in: <minutes>m',
            ),
          ).toMatchSnapshot();
        });
      });
    },
  );

  given(
    '[case4] the host holds the key ONLY under @all, and it is locked',
    () => {
      const scene = useBeforeAll(async () => {
        const repo = await genRepoThatDemandsKey();
        const set = setKeyIntoVault({
          repo,
          org: '@all',
          env: 'test',
          key: KEY,
          value: 'value-from-all-test',
        });
        // .why = no unlock: the vault holds the key, the daemon does not
        const get = invokeRhachetCliBinary({
          args: ['keyrack', 'get', '--key', KEY, '--env', 'test'],
          cwd: repo.path,
          env: asEnvOfRepo(repo),
          logOnError: false,
        });
        // .why = a locked @all key leaves the attempt on the demanded slug, so the machine-wide
        //        narrow drops it; the sweep is empty and the notice must say why, truthfully
        const getOrgAll = invokeRhachetCliBinary({
          args: ['keyrack', 'get', '--for', 'repo', '--env', 'test', '--org', '@all', '--json'],
          cwd: repo.path,
          env: asEnvOfRepo(repo),
          logOnError: false,
        });
        // .why = the operator runs the tip exactly as rendered, then reads again
        const tipRun = invokeRhachetCliBinary({
          args: ['keyrack', 'unlock', '--env', 'test', '--key', KEY],
          cwd: repo.path,
          env: asEnvOfRepo(repo),
          logOnError: false,
        });
        const getAfterTip = invokeRhachetCliBinary({
          args: ['keyrack', 'get', '--key', KEY, '--env', 'test', '--json'],
          cwd: repo.path,
          env: asEnvOfRepo(repo),
          logOnError: false,
        });
        return { repo, set, get, getOrgAll, tipRun, getAfterTip };
      });

      then('the @all key is set', () => {
        expect(scene.set.status).toEqual(0);
      });

      when('[t0] the repo reads its own demand', () => {
        then(
          'the status is locked — the host holds a key that covers it',
          () => {
            const output = `${scene.get.stdout}${scene.get.stderr}`;
            expect(output).toContain('locked');
            expect(output).not.toContain('absent');
          },
        );

        then('the tip names the unlock, never a per-org set', () => {
          const output = `${scene.get.stdout}${scene.get.stderr}`;
          expect(output).toContain('rhx keyrack unlock');
          expect(output).not.toContain('rhx keyrack set');
        });

        then('no value is handed back', () => {
          expect(scene.get.stdout).not.toContain('value-from-all-test');
        });

        // .note = the flat `tip:` leaf is the extant keyrack shape (the aws-params snapshot carries
        //         it too), snapped here to pin the command it names, never to sanction the shape;
        //         a repair of the tip node moves this snapshot in the same change
        then('the render a human reads is snapped', () => {
          expect({
            stdout: asSnapshotSafe(scene.get.stdout),
            stderr: asSnapshotSafe(scene.get.stderr),
          }).toMatchSnapshot();
        });
      });

      when('[t0b] the machine-wide sweep reads while the key is locked', () => {
        then('the sweep is empty, hands back no value, and says why', () => {
          expect(scene.getOrgAll.status).toEqual(0);
          expect(scene.getOrgAll.stdout).not.toContain('value-from-all-test');
          expect(scene.getOrgAll.stderr).toContain(
            'an unlocked one answers a demand',
          );
        });

        then('the empty sweep, as a robot and a human read it, is snapped', () => {
          expect({
            stdout: asSnapshotSafe(scene.getOrgAll.stdout),
            stderr: asSnapshotSafe(scene.getOrgAll.stderr),
          }).toMatchSnapshot();
        });
      });

      when('[t1] the operator runs the tip, then reads again', () => {
        then('the tip, as rendered, unlocks', () => {
          expect({
            status: scene.tipRun.status,
            stderr: scene.tipRun.stderr,
          }).toMatchObject({ status: 0 });
        });

        then('the read is granted under the @all slug', () => {
          expect(scene.getAfterTip.status).toEqual(0);
          expect(scene.getAfterTip.stdout).toContain(`@all.test.${KEY}`);
          expect(scene.getAfterTip.stdout).toContain('granted');
        });

        // .note = the payload is projected before it is snapped: a raw grant carries a live
        //         expiry stamp and the secret, and neither belongs in a committed artifact
        then('the read the robot parses is snapped, projected', () => {
          const payload = JSON.parse(scene.getAfterTip.stdout) as {
            status: string;
            grant: { slug: string; env: string };
          };
          expect({
            status: payload.status,
            slug: payload.grant.slug,
            env: payload.grant.env,
          }).toMatchSnapshot();
        });
      });
    },
  );

  given(
    '[case5] the host holds @all keys only at another env or another name',
    () => {
      const scene = useBeforeAll(async () => {
        const repo = await genRepoThatDemandsKey();
        const sets = [
          setKeyIntoVault({
            repo,
            org: '@all',
            env: 'prod',
            key: KEY,
            value: 'value-from-all-prod',
          }),
          setKeyIntoVault({
            repo,
            org: '@all',
            env: 'test',
            key: `${KEY}_OTHER`,
            value: 'value-from-all-test-other',
          }),
        ];
        return { repo, sets, ...unlockThenSourceStrict({ repo }) };
      });

      // .note = the other-org near-miss is clamped at the unit grain
      //         (decideIsKeySlugEqual.test.ts [case3], getAllKeyrackProbeSlugs.test.ts): a repo
      //         bound to `testorg` cannot seed a `sandpine` key here without its allowlist
      then('each near-miss key is set', () => {
        expect(scene.sets.map((set) => set.status)).toEqual([0, 0]);
      });

      when('[t0] the repo sources its demands under --strict', () => {
        then('the strict gate refuses with exit 2', () => {
          expect(scene.source.status).toEqual(2);
        });

        then('no near-miss value leaks into the export', () => {
          expect(scene.source.stdout.trim()).toEqual('');
        });

        then('the refusal names the demanded key', () => {
          expect(scene.source.stderr).toContain(KEY);
        });

        // .note = the flat `tip:` leaf is the extant keyrack shape, snapped to pin the command it
        //         names and never to sanction the shape; a repair of the tip node moves this
        //         snapshot in the same change
        then('the refusal a human reads is snapped', () => {
          expect({
            stdout: asSnapshotSafe(scene.source.stdout),
            stderr: asSnapshotSafe(scene.source.stderr),
          }).toMatchSnapshot();
        });
      });
    },
  );
});
