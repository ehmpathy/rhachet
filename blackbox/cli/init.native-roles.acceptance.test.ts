import * as fs from 'node:fs/promises';
import * as path from 'node:path';

import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { genTestTempRepo } from '@/blackbox/.test/infra/genTestTempRepo';
import {
  asSnapshotSafe,
  invokeRhachetCliBinary,
} from '@/blackbox/.test/infra/invokeRhachetCliBinary';
import {
  getActorBootMdBySlug,
  getAllActorBootMds,
  putBrainAdapterOfTest,
  putNativeRoleAlphaBudgeted,
  putNativeRoleAny,
  putNativeRoleSide,
  putNativeRoleSurfer,
} from '@/blackbox/.test/infra/putNativeRoles';
import { setupStubBrainPath } from '@/blackbox/.test/infra/setupStubBrainPath';

/**
 * .what = the cli, run in a HOME with no grove, so no brain dir arrow reaches the host
 */
const invoke = (
  input: Parameters<typeof invokeRhachetCliBinary>[0],
): ReturnType<typeof invokeRhachetCliBinary> =>
  invokeRhachetCliBinary({
    ...input,
    env: { HOME: genTempDir({ slug: 'native-roles-home' }), ...input.env },
  });

/**
 * .what = the cli output, with volatile bytes masked, for a snapshot
 */
const asOutputSafe = (input: {
  stdout: string;
  stderr: string;
}): { stdout: string; stderr: string } => ({
  stdout: asSnapshotSafe(input.stdout),
  stderr: asSnapshotSafe(input.stderr),
});

/**
 * .what = the acceptance proof of requirements case 30: with no manifest, the ambient actor boots
 *         `.this/any` alone of the native roles, beside the package roles
 * .why = the three tests of the wish, walked through the built cli: a native role no one names
 *        boots in neither `rhx init` nor a bare enroll, and `--roles +<name>` boots it
 */
describe('rhachet init and enroll — a native role no one names (requirements case 30)', () => {
  given('[case1] a repo with no manifest, `.this/any` and `.this/side`, and one package role', () => {
    const repo = useBeforeAll(async () => {
      const one = await genTestTempRepo({ fixture: 'with-same-slug-roles' });
      await putNativeRoleAny({ repo: one.path });
      await putNativeRoleSide({ repo: one.path });
      return { path: one.path, stubPath: setupStubBrainPath({ dir: one.path }) };
    });

    when('[t0] `rhx init` links the roles and renders the repo actor', () => {
      const result = useBeforeAll(async () => {
        const init = await invoke({
          args: ['init', '--roles', 'alpha/surfer'],
          cwd: repo.path,
        });
        return { init, bootAll: await getAllActorBootMds({ repo: repo.path }) };
      });

      then('init exits 0', () => {
        expect(result.init.status).toEqual(0);
      });

      then('`.this/any` boots, and the unnamed native role does not', () => {
        expect(result.bootAll).toContain('native: blow the whistle');
        expect(result.bootAll).not.toContain('native: sidestep the crowd');
      });

      then('the package role boots beside `.this/any`', () => {
        expect(result.bootAll).toContain('alpha: ride a longboard on small days');
      });

      then('the init stdout matches its snapshot', () => {
        expect(asOutputSafe(result.init)).toMatchSnapshot();
      });

      then('the rendered boot matches its snapshot', () => {
        expect(asSnapshotSafe(result.bootAll)).toMatchSnapshot();
      });
    });

    when('[t1] a bare `rhx enroll claude` is run', () => {
      const result = useBeforeAll(async () => {
        const enrolled = await invoke({
          args: ['enroll', 'claude'],
          cwd: repo.path,
          env: { PATH: repo.stubPath },
        });
        return { enrolled, bootAll: await getAllActorBootMds({ repo: repo.path }) };
      });

      then('enroll exits 0', () => {
        expect(result.enrolled.status).toEqual(0);
      });

      then('the unnamed native role boots in no actor', () => {
        expect(result.bootAll).not.toContain('native: sidestep the crowd');
      });

      then('the enroll output matches its snapshot', () => {
        expect(asOutputSafe(result.enrolled)).toMatchSnapshot();
      });
    });

    when('[t2] the native role is added by name, `rhx enroll claude --roles +side`', () => {
      const result = useBeforeAll(async () => {
        const enrolled = await invoke({
          args: ['enroll', 'claude', '--roles', '+side'],
          cwd: repo.path,
          env: { PATH: repo.stubPath },
        });
        return { enrolled, bootAll: await getAllActorBootMds({ repo: repo.path }) };
      });

      then('enroll exits 0', () => {
        expect(result.enrolled.status).toEqual(0);
      });

      then('the native role boots, beside `.this/any`', () => {
        expect(result.bootAll).toContain('native: sidestep the crowd');
        expect(result.bootAll).toContain('native: blow the whistle');
      });

      then('the boot corpus matches its snapshot', () => {
        expect(asSnapshotSafe(result.bootAll)).toMatchSnapshot();
      });

      then('the enroll output matches its snapshot', () => {
        expect(asOutputSafe(result.enrolled)).toMatchSnapshot();
      });
    });

    when('[t3] a role no one links is added by name, `--roles +zzznope`', () => {
      const result = useBeforeAll(async () =>
        invoke({
          args: ['enroll', 'claude', '--roles', '+zzznope'],
          cwd: repo.path,
          env: { PATH: repo.stubPath },
          logOnError: false,
        }),
      );

      then('it is refused, and the hint names the linked set', () => {
        expect(result.status).toEqual(2);
        expect(`${result.stdout}${result.stderr}`).toContain("role 'zzznope' not found");
        expect(`${result.stdout}${result.stderr}`).toContain('side');
      });

      then('the refusal matches its snapshot', () => {
        expect(asOutputSafe(result)).toMatchSnapshot();
      });
    });
  });

  given('[case3] a repo with no manifest, no `.this/any`, a native role `side`, and one package role', () => {
    const repo = useBeforeAll(async () => {
      const one = await genTestTempRepo({ fixture: 'with-same-slug-roles' });
      await putNativeRoleSide({ repo: one.path });
      return { path: one.path };
    });

    when('[t0] `rhx init` links the roles and renders the repo actor', () => {
      const result = useBeforeAll(async () => {
        const init = await invoke({
          args: ['init', '--roles', 'alpha/surfer'],
          cwd: repo.path,
        });
        return { init, bootAll: await getAllActorBootMds({ repo: repo.path }) };
      });

      then('init exits 0', () => {
        expect(result.init.status).toEqual(0);
      });

      then('no native role boots, and the package role does', () => {
        expect(result.bootAll).not.toContain('native: sidestep the crowd');
        expect(result.bootAll).toContain('alpha: ride a longboard on small days');
      });

      then('the rendered boot matches its snapshot', () => {
        expect(asSnapshotSafe(result.bootAll)).toMatchSnapshot();
      });

      then('the init stdout matches its snapshot', () => {
        expect(asOutputSafe(result.init)).toMatchSnapshot();
      });
    });
  });

  given('[case4] a delta actor, enrolled with `--roles -any`, where a native role shares a slug with a package role', () => {
    const repo = useBeforeAll(async () => {
      const one = await genTestTempRepo({ fixture: 'with-same-slug-roles' });
      await putNativeRoleAny({ repo: one.path });
      await putNativeRoleSurfer({ repo: one.path });
      const stubPath = setupStubBrainPath({ dir: one.path });
      const init = await invoke({
        args: ['init', '--roles', 'alpha/surfer,beta/surfer'],
        cwd: one.path,
      });
      if (init.status !== 0)
        throw new Error(`init failed: ${init.stdout}${init.stderr}`);
      const enroll = await invoke({
        args: ['enroll', 'claude', '--roles', '-any'],
        cwd: one.path,
        env: { PATH: stubPath },
      });
      if (enroll.status !== 0)
        throw new Error(`enroll failed: ${enroll.stdout}${enroll.stderr}`);
      return { path: one.path };
    });

    when('[t0] `rhx init` re-derives the delta actor from the ambient set', () => {
      const result = useBeforeAll(async () => {
        const init = await invoke({
          args: ['init', '--roles', '-beta/surfer'],
          cwd: repo.path,
        });
        const dirActors = path.join(repo.path, '.agent', '.actors');
        const names = (await fs.readdir(dirActors)).filter((name) =>
          name.startsWith('actor.via.'),
        );
        const records = await Promise.all(
          Array.from(names, async (name) => {
            const entries = await fs.readdir(path.join(dirActors, name));
            if (!entries.includes('actor.json')) return null;
            return JSON.parse(
              await fs.readFile(path.join(dirActors, name, 'actor.json'), 'utf8'),
            ) as { roles: string[]; rolesDelta: string[] | null };
          }),
        );
        const rolesOfDeltas = records.flatMap((record) =>
          record && record.rolesDelta ? [record.roles] : [],
        );
        return {
          init,
          rolesOfDeltas,
          bootAll: await getAllActorBootMds({ repo: repo.path }),
        };
      });

      then('init exits 0', () => {
        expect(result.init.status).toEqual(0);
      });

      then('the delta actor is on disk', () => {
        expect(result.rolesOfDeltas.length).toBeGreaterThan(0);
      });

      then('each delta actor records the package roles alone, never the native role of their slug', () => {
        for (const roles of result.rolesOfDeltas) {
          expect(roles).toEqual(['alpha/surfer']);
        }
      });

      then('no actor boots the native role of the shared slug', () => {
        expect(result.bootAll).not.toContain('native: surf the local break');
      });

      then('the init stdout matches its snapshot', () => {
        expect(asOutputSafe(result.init)).toMatchSnapshot();
      });
    });
  });

  given('[case5] a bare enroll, where a native role shares a slug with two package roles', () => {
    const repo = useBeforeAll(async () => {
      const one = await genTestTempRepo({ fixture: 'with-same-slug-roles' });
      await putNativeRoleAny({ repo: one.path });
      await putNativeRoleSurfer({ repo: one.path });
      const init = await invoke({
        args: ['init', '--roles', 'alpha/surfer,beta/surfer'],
        cwd: one.path,
      });
      if (init.status !== 0)
        throw new Error(`init failed: ${init.stdout}${init.stderr}`);
      return { path: one.path, stubPath: setupStubBrainPath({ dir: one.path }) };
    });

    when('[t0] a bare `rhx enroll claude` is run', () => {
      const result = useBeforeAll(async () => {
        const enrolled = await invoke({
          args: ['enroll', 'claude'],
          cwd: repo.path,
          env: { PATH: repo.stubPath },
        });
        return { enrolled, bootAll: await getAllActorBootMds({ repo: repo.path }) };
      });

      then('enroll exits 0', () => {
        expect(result.enrolled.status).toEqual(0);
      });

      then('the package roles boot, and the native role of their slug does not', () => {
        expect(result.bootAll).toContain('alpha: ride a longboard on small days');
        expect(result.bootAll).toContain('beta: ride a shortboard on big days');
        expect(result.bootAll).not.toContain('native: surf the local break');
      });
    });
  });

  // .note = the declared-actor cast site of the pin, end to end through the cli: the repo actor's
  //   recorded roles are the pinned refs of its ambient set
  given(
    '[case2] a declared repo actor over a base, where a native role shares a slug with a package role (F009)',
    () => {
      const repo = useBeforeAll(async () => {
        const one = await genTestTempRepo({ fixture: 'with-same-slug-roles' });
        await putNativeRoleAny({ repo: one.path });
        await putNativeRoleSurfer({ repo: one.path });
        await fs.writeFile(
          path.join(one.path, '.agent', 'actors.yml'),
          [
            "ambient: '@crew'",
            'actor:',
            '  - slug: base',
            '    brain: anthropic/claude/code',
            '    roles: [alpha/surfer]',
            '  - slug: crew',
            '    roles:',
            "      - '@base'",
            '      - +beta/surfer',
            '',
          ].join('\n'),
        );
        const init = await invoke({ args: ['init'], cwd: one.path });
        if (init.status !== 0)
          throw new Error(
            `init from the manifest failed: ${init.stdout}${init.stderr}`,
          );
        return {
          path: one.path,
          init,
          bootCrew: await getActorBootMdBySlug({ repo: one.path, slug: 'crew' }),
          rolesOfRepoActor: (
            JSON.parse(
              await fs.readFile(
                path.join(
                  one.path,
                  '.agent',
                  '.actors',
                  'actor.via.slug=crew',
                  'actor.json',
                ),
                'utf8',
              ),
            ) as { roles: string[] }
          ).roles,
        };
      });

      when('[t0] `rhx init` re-derives the declared actor `crew` from the manifest', () => {
        then('init exits 0', () => {
          expect(repo.init.status).toEqual(0);
        });

        then('`crew` boots both package roles of the slug', () => {
          expect(repo.bootCrew).toContain('alpha: ride a longboard on small days');
          expect(repo.bootCrew).toContain('beta: ride a shortboard on big days');
        });

        then('`crew` does not re-admit the native role that shares the slug', () => {
          expect(repo.bootCrew).not.toContain('native: surf the local break');
        });

        then('the repo actor records its roles as pinned refs, never as the bare slug', () => {
          expect(repo.rolesOfRepoActor).toContain('alpha/surfer');
          expect(repo.rolesOfRepoActor).toContain('beta/surfer');
          expect(repo.rolesOfRepoActor).not.toContain('surfer');
        });

        then('the init stdout matches its snapshot', () => {
          expect(asOutputSafe(repo.init)).toMatchSnapshot();
        });

        then('the boot of `crew` matches its snapshot', () => {
          expect(asSnapshotSafe(repo.bootCrew)).toMatchSnapshot();
        });
      });
    },
  );

  // .note = F002 walked through the cli: a budgeted native role that the ambient set leaves out
  //   carries the stop sweep, so the repo actor's hooks name a role no bare enroll boots. the
  //   spawn check must not refuse that enroll, in init-then-enroll order, twice over
  const CASES_OF_SWEEP_CARRIER = [
    {
      slug: '[case7]',
      title: 'an unbudgeted `.this/any` and a budgeted `.this/alpha`',
      isAny: true,
    },
    {
      slug: '[case8]',
      title: 'no `.this/any` and a budgeted `.this/alpha`',
      isAny: false,
    },
  ];
  CASES_OF_SWEEP_CARRIER.forEach((thisCase) =>
    given(
      `${thisCase.slug} a repo with no manifest, ${thisCase.title}, and no mod`,
      () => {
        const repo = useBeforeAll(async () => {
          const one = await genTestTempRepo({ fixture: 'with-same-slug-roles' });
          if (thisCase.isAny) await putNativeRoleAny({ repo: one.path });
          await putNativeRoleAlphaBudgeted({ repo: one.path });
          await putBrainAdapterOfTest({ repo: one.path });
          return { path: one.path, stubPath: setupStubBrainPath({ dir: one.path }) };
        });

        const result = useBeforeAll(async () => {
          const runs = [];
          for (const args of [
            ['init', '--hooks', '--roles', 'alpha/surfer'],
            ['enroll', 'claude'],
            ['init', '--hooks', '--roles', 'alpha/surfer'],
            ['enroll', 'claude'],
          ])
            runs.push(
              await invoke({
                args,
                cwd: repo.path,
                env: args[0] === 'enroll' ? { PATH: repo.stubPath } : {},
              }),
            );
          return {
            runs,
            bootAll: await getAllActorBootMds({ repo: repo.path }),
            settingsOfRepoActor: await fs.readFile(
              path.join(
                repo.path,
                '.agent',
                '.actors',
                'actor.via.repo=ambient',
                'brain',
                '.claude',
                'hooks.dispatch.manifest',
              ),
              'utf8',
            ),
          };
        });

        when('[t0] init, a bare enroll, and a second of each are run', () => {
          // the premise of the case: the sweep sits in the repo actor, authored by the role no enroll boots
          then('the repo actor carries the stop sweep, authored by `.this/alpha`', () => {
            expect(result.settingsOfRepoActor).toContain('roles cost --all');
            expect(result.settingsOfRepoActor).toContain('repo=.this/role=alpha');
          });

          then('each of the four exits 0', () => {
            // a failed run names its stderr in the diff
            expect(
              Array.from(result.runs, (run) => ({
                status: run.status,
                fault: run.status === 0 ? '' : run.stderr,
              })),
            ).toEqual(
              Array.from({ length: 4 }, () => ({ status: 0, fault: '' })),
            );
          });

          then('no enroll is refused for a hook of a role it did not enroll', () => {
            expect(result.runs[1]?.stderr).not.toContain('ConstraintError');
            expect(result.runs[3]?.stderr).not.toContain('ConstraintError');
          });

          then('the budgeted native role is out of the boot, as the wish asks', () => {
            expect(result.bootAll).not.toContain('native: check the tide');
          });
        });
      },
    ),
  );

  // .note = the control of [case7] and [case8]: the same repo, plus one hook of a native role no
  //   enroll boots, which is no sweep. the check must refuse it, or a clean pass above proves naught
  given(
    '[case9] a repo with no manifest and a budgeted `.this/alpha`, plus a hook of the unenrolled `.this/side`',
    () => {
      const repo = useBeforeAll(async () => {
        const one = await genTestTempRepo({ fixture: 'with-same-slug-roles' });
        await putNativeRoleAny({ repo: one.path });
        await putNativeRoleAlphaBudgeted({ repo: one.path });
        await putNativeRoleSide({ repo: one.path });
        await putBrainAdapterOfTest({ repo: one.path });
        return { path: one.path, stubPath: setupStubBrainPath({ dir: one.path }) };
      });

      const result = useBeforeAll(async () => {
        const init = await invoke({
          args: ['init', '--hooks', '--roles', 'alpha/surfer'],
          cwd: repo.path,
        });
        const pathSettings = path.join(
          repo.path,
          '.agent',
          '.actors',
          'actor.via.repo=ambient',
          'brain',
          '.claude',
          'settings.of.repo.json',
        );
        const settings = JSON.parse(await fs.readFile(pathSettings, 'utf8')) as {
          hooks: Record<string, unknown[]>;
        };
        settings.hooks.SessionStart = [
          ...(settings.hooks.SessionStart ?? []),
          {
            matcher: '*',
            hooks: [
              {
                type: 'command',
                command: 'echo side-hook',
                author: 'repo=.this/role=side',
              },
            ],
          },
        ];
        await fs.writeFile(pathSettings, JSON.stringify(settings, null, 2));
        const enrolled = await invoke({
          args: ['enroll', 'claude'],
          cwd: repo.path,
          env: { PATH: repo.stubPath },
        });
        return { init, enrolled };
      });

      when('[t0] a bare enroll is run over the repo actor that names `.this/side` in a hook', () => {
        then('init exits 0', () => {
          expect(result.init.status).toEqual(0);
        });

        then('the enroll is refused, for the hook of a role it did not enroll', () => {
          expect(result.enrolled.status).not.toEqual(0);
          expect(result.enrolled.stderr).toContain(
            'a clone would load hooks from roles it is not enrolled in',
          );
          expect(result.enrolled.stderr).toContain('repo=.this/role=side');
        });

        then('the refusal names the hook of `.this/side`, and never the sweep of `.this/alpha`', () => {
          expect(result.enrolled.stderr).not.toContain('repo=.this/role=alpha');
        });
      });
    },
  );

  // .note = the third test of the wish, through the cli: a manifest that names a native role
  //   boots it, with no `.this/any` filter in the way
  given(
    '[case6] a declared repo actor whose roles name the native roles `any` and `side`',
    () => {
      const repo = useBeforeAll(async () => {
        const one = await genTestTempRepo({ fixture: 'with-same-slug-roles' });
        await putNativeRoleAny({ repo: one.path });
        await putNativeRoleSide({ repo: one.path });
        await fs.writeFile(
          path.join(one.path, '.agent', 'actors.yml'),
          [
            "ambient: '@crew'",
            'actor:',
            '  - slug: crew',
            '    brain: anthropic/claude/code',
            '    roles:',
            '      - .this/any',
            '      - .this/side',
            '      - alpha/surfer',
            '',
          ].join('\n'),
        );
        const init = await invoke({ args: ['init'], cwd: one.path });
        if (init.status !== 0)
          throw new Error(
            `init from the manifest failed: ${init.stdout}${init.stderr}`,
          );
        return {
          init,
          bootCrew: await getActorBootMdBySlug({ repo: one.path, slug: 'crew' }),
        };
      });

      when('[t0] `rhx init` renders the declared actor `crew` from the manifest', () => {
        then('init exits 0', () => {
          expect(repo.init.status).toEqual(0);
        });

        then('`crew` boots each native role the manifest names', () => {
          expect(repo.bootCrew).toContain('native: blow the whistle');
          expect(repo.bootCrew).toContain('native: sidestep the crowd');
        });

        then('`crew` boots the package role it names, and not the one it leaves out', () => {
          expect(repo.bootCrew).toContain('alpha: ride a longboard on small days');
          expect(repo.bootCrew).not.toContain('beta: ride a shortboard on big days');
        });

        then('the boot of `crew` matches its snapshot', () => {
          expect(asSnapshotSafe(repo.bootCrew)).toMatchSnapshot();
        });
      });
    },
  );
});
