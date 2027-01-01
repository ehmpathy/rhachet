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

  // .note = F009 walk: the declared-actor cast site of the pin, end to end through the cli.
  //   measured: with the pin at `syncBootsForBrainDirs` line 136 reverted to bare slugs, this case
  //   stays green, so it proves the flow and not the pin at that site (F009 carries the result)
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

        then('the init stdout matches its snapshot', () => {
          expect(asOutputSafe(repo.init)).toMatchSnapshot();
        });

        then('the boot of `crew` matches its snapshot', () => {
          expect(asSnapshotSafe(repo.bootCrew)).toMatchSnapshot();
        });
      });
    },
  );
});
