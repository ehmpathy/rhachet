import {
  genTempDir,
  getError,
  given,
  then,
  useBeforeAll,
  when,
} from 'test-fns';

import { genSampleFileTree } from '@src/.test/assets/genSampleFileTree';
import { getAllRepoThisRoleContentDefects } from '@src/domain.operations/boot/getAllRepoThisRoleContentDefects';

import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { REPO_THIS_BUDGET_HOOK_COMMAND } from './asRepoThisSweepCarrierRole';
import { getAllRepoThisRolesWithHooks } from './getAllRepoThisRolesWithHooks';

/**
 * .what = a temp repo with one boot.yml per `.agent/repo=.this/role=$slug` given
 * .note = a null spec makes the role dir with no boot.yml at all
 */
const genRepoWithRoleBoots = (input: {
  slug: string;
  roles: Record<string, string | null>;
}): string => {
  const repo = genTempDir({ slug: input.slug });
  Object.entries(input.roles).forEach(([roleSlug, bootYml]) =>
    genSampleFileTree({
      dir: join(repo, '.agent', 'repo=.this', `role=${roleSlug}`),
      files: bootYml === null ? {} : { 'boot.yml': bootYml },
    }),
  );
  return repo;
};

const BOOT_YML_BUDGETED = 'budget:\n  tokens: 5_000\nbriefs:\n  say: []\n';
const BOOT_YML_UNBUDGETED = 'briefs:\n  say: []\n';

/**
 * .what = clamps when rhachet arms its one framework-owned hook, the `.this` budget gate
 * .why = the gate is the opt-in a `boot.yml` budget buys; a reader that drops it leaves a cap
 *        no stop enforces, and one that installs it per role runs the repo-wide sweep N times
 *
 * .note = INTEGRATION grain: it reads the filesystem
 */
describe('getAllRepoThisRolesWithHooks', () => {
  given('[case1] a repo with no .agent/repo=.this dir', () => {
    const scene = useBeforeAll(async () => ({
      result: getAllRepoThisRolesWithHooks({
        gitroot: genTempDir({ slug: 'repo-this-hooks-absent' }),
      }),
    }));

    when('[t0] the roles are read', () => {
      then('it returns no roles and no errors', () => {
        expect(scene.result).toEqual({
          roles: [],
          errors: [],
          isCloned: false,
          isArmedByMods: false,
        });
      });
    });
  });

  given('[case2] .this roles, none of which declares a budget', () => {
    const scene = useBeforeAll(async () => ({
      result: getAllRepoThisRolesWithHooks({
        gitroot: genRepoWithRoleBoots({
          slug: 'repo-this-hooks-unbudgeted',
          roles: { any: BOOT_YML_UNBUDGETED, notes: null },
        }),
      }),
    }));

    when('[t0] the roles are read', () => {
      then('no gate is armed, since no role opted in', () => {
        expect(scene.result).toEqual({
          roles: [],
          errors: [],
          isCloned: false,
          isArmedByMods: false,
        });
      });
    });
  });

  given('[case3] one budgeted role beside an unbudgeted one', () => {
    const scene = useBeforeAll(async () => ({
      result: getAllRepoThisRolesWithHooks({
        gitroot: genRepoWithRoleBoots({
          slug: 'repo-this-hooks-one',
          roles: { any: BOOT_YML_UNBUDGETED, tuner: BOOT_YML_BUDGETED },
        }),
      }),
    }));

    when('[t0] the roles are read', () => {
      then('the budgeted role carries the gate, under repo=.this', () => {
        expect(scene.result.errors).toEqual([]);
        expect(
          scene.result.roles.map((role) => [role.repo, role.slug]),
        ).toEqual([['.this', 'tuner']]);
      });

      then('the gate is the repo-wide onStop budget sweep', () => {
        expect(scene.result.roles[0]?.hooks?.onBrain).toEqual({
          onStop: [
            { command: REPO_THIS_BUDGET_HOOK_COMMAND, timeout: 'PT60S' },
          ],
        });
        expect(REPO_THIS_BUDGET_HOOK_COMMAND).toEqual(
          './node_modules/.bin/rhachet roles cost --all --when hook.onStop',
        );
      });
    });
  });

  given('[case4] several budgeted roles', () => {
    const scene = useBeforeAll(async () => ({
      result: getAllRepoThisRolesWithHooks({
        gitroot: genRepoWithRoleBoots({
          slug: 'repo-this-hooks-several',
          roles: {
            tuner: BOOT_YML_BUDGETED,
            any: BOOT_YML_BUDGETED,
            keyrack: BOOT_YML_BUDGETED,
          },
        }),
      }),
    }));

    when('[t0] the roles are read', () => {
      then(
        'the gate is armed once, on the first budgeted role in slug order',
        () => {
          expect(scene.result.roles.map((role) => role.slug)).toEqual(['any']);
        },
      );
    });
  });

  given('[case5] a malformed boot.yml beside a budgeted one', () => {
    const scene = useBeforeAll(async () => {
      const gitroot = genRepoWithRoleBoots({
        slug: 'repo-this-hooks-malformed',
        roles: {
          any: BOOT_YML_BUDGETED,
          broken: 'budget:\n  tokens: lots\n',
        },
      });
      return {
        result: getAllRepoThisRolesWithHooks({ gitroot }),
        defects: await getAllRepoThisRoleContentDefects({ cwd: gitroot }),
      };
    });

    when('[t0] the roles are read', () => {
      then('the gate is still armed by the healthy role', () => {
        expect(scene.result.roles.map((role) => role.slug)).toEqual(['any']);
      });

      then(
        'the malformed role is a content defect: it raises no sync error',
        () => {
          expect(scene.result.errors).toEqual([]);
        },
      );

      then(
        'the stop sweep names the malformed spec, with the parser line',
        () => {
          // the error moved, never vanished: the sweep and its receipt name it
          //   (`rule.forbid.content-checks-that-halt-enroll`)
          const defect = scene.defects.find(
            (one) =>
              one.pathToFile === '.agent/repo=.this/role=broken/boot.yml',
          );
          expect(defect?.kind).toEqual('spec-unparsed');
          expect(defect?.detail).toBeTruthy();
        },
      );
    });
  });

  given('[case6] a boot.yml that is not valid yaml', () => {
    const scene = useBeforeAll(async () => {
      const gitroot = genRepoWithRoleBoots({
        slug: 'repo-this-hooks-badyaml',
        roles: { any: 'budget: [unclosed\n' },
      });
      return {
        result: getAllRepoThisRolesWithHooks({ gitroot }),
        defects: await getAllRepoThisRoleContentDefects({ cwd: gitroot }),
      };
    });

    when('[t0] the roles are read', () => {
      then(
        'it arms the sweep on itself, since its budget is unknown, not absent (F17)',
        () => {
          expect(
            scene.result.roles.map((role) => [role.repo, role.slug]),
          ).toEqual([['.this', 'any']]);
        },
      );

      then('it raises no sync error, so a rerender never halts on it', () => {
        expect(scene.result.errors).toEqual([]);
      });

      then('the stop sweep names the spec with the yaml fault', () => {
        expect(scene.defects.map((one) => [one.kind, one.pathToFile])).toEqual([
          ['spec-unparsed', '.agent/repo=.this/role=any/boot.yml'],
        ]);
        expect(scene.defects[0]?.detail).toContain('invalid yaml');
      });
    });
  });

  given('[case6.1] a boot.yml that parses as yaml but mixes two modes', () => {
    const scene = useBeforeAll(async () => ({
      result: getAllRepoThisRolesWithHooks({
        gitroot: genRepoWithRoleBoots({
          slug: 'repo-this-hooks-mixedmode',
          roles: {
            any: 'briefs:\n  say:\n    - briefs/a.md\nalways:\n  briefs:\n    say:\n      - briefs/a.md\n',
          },
        }),
      }),
    }));

    when('[t0] the roles are read', () => {
      then('it arms the sweep on itself, with no sync error', () => {
        expect(
          scene.result.roles.map((role) => [role.repo, role.slug]),
        ).toEqual([['.this', 'any']]);
        expect(scene.result.errors).toEqual([]);
      });
    });
  });

  given('[case7] a boot.yml path that is a directory, not a file', () => {
    const gitroot = useBeforeAll(async () => {
      const repo = genRepoWithRoleBoots({
        slug: 'repo-this-hooks-isdir',
        roles: { any: null },
      });
      mkdirSync(join(repo, '.agent', 'repo=.this', 'role=any', 'boot.yml'));
      return { path: repo };
    });

    when('[t0] the roles are read', () => {
      then(
        'the read fault throws, never returned as a spec error',
        async () => {
          const error = await getError(() =>
            getAllRepoThisRolesWithHooks({ gitroot: gitroot.path }),
          );
          expect((error as NodeJS.ErrnoException).code).toEqual('EISDIR');
        },
      );
    });
  });

  given('[case8] a role mod, and no budgeted .this role', () => {
    const scene = useBeforeAll(async () => {
      const repo = genRepoWithRoleBoots({
        slug: 'repo-this-hooks-mods',
        roles: { any: BOOT_YML_UNBUDGETED },
      });
      genSampleFileTree({
        dir: join(repo, '.agent', 'repo=.mods', 'role=surfer'),
        files: { 'boot.yml': 'of: test/surfer@1.0.0\n' },
      });
      genSampleFileTree({
        dir: join(repo, '.agent', 'repo=.mods', 'role=mechanic'),
        files: { 'boot.yml': 'of: ehmpathy/mechanic@1.0.0\n' },
      });
      return { result: getAllRepoThisRolesWithHooks({ gitroot: repo }) };
    });

    when('[t0] the roles are read', () => {
      then(
        'the mods arm the one stop sweep, once, carried by role=any under repo=.this',
        () => {
          expect(scene.result.errors).toEqual([]);
          expect(
            scene.result.roles.map((role) => [role.repo, role.slug]),
          ).toEqual([['.this', 'any']]);
          expect(scene.result.roles[0]?.hooks?.onBrain).toEqual({
            onStop: [
              { command: REPO_THIS_BUDGET_HOOK_COMMAND, timeout: 'PT60S' },
            ],
          });
        },
      );
    });
  });

  given('[case8.1] a role mod, in a repo with no .agent/repo=.this dir', () => {
    const scene = useBeforeAll(async () => {
      const repo = genTempDir({ slug: 'repo-this-hooks-mods-only' });
      genSampleFileTree({
        dir: join(repo, '.agent', 'repo=.mods', 'role=surfer'),
        files: { 'boot.yml': 'of: test/surfer@1.0.0\n' },
      });
      return { result: getAllRepoThisRolesWithHooks({ gitroot: repo }) };
    });

    when('[t0] the roles are read', () => {
      then('the mod alone arms the stop sweep, carried by role=any', () => {
        expect(scene.result.errors).toEqual([]);
        expect(
          scene.result.roles.map((role) => [role.repo, role.slug]),
        ).toEqual([['.this', 'any']]);
      });
    });
  });

  given('[case8.2] a mods dir that holds only a stray entry', () => {
    const scene = useBeforeAll(async () => {
      const repo = genTempDir({ slug: 'repo-this-hooks-mods-stray' });
      genSampleFileTree({
        dir: join(repo, '.agent', 'repo=.mods'),
        files: { 'notes.md': 'not a role\n' },
      });
      return { result: getAllRepoThisRolesWithHooks({ gitroot: repo }) };
    });

    when('[t0] the roles are read', () => {
      then(
        'the stray arms the stop sweep, so the stop names it until cured (C0)',
        () => {
          expect(scene.result.errors).toEqual([]);
          expect(
            scene.result.roles.map((role) => [role.repo, role.slug]),
          ).toEqual([['.this', 'any']]);
        },
      );
    });
  });

  given('[case8.3] a file where the mods dir belongs', () => {
    const scene = useBeforeAll(async () => {
      const repo = genTempDir({ slug: 'repo-this-hooks-mods-unreadable' });
      genSampleFileTree({
        dir: join(repo, '.agent'),
        files: { 'repo=.mods': 'not a dir\n' },
      });
      return { result: getAllRepoThisRolesWithHooks({ gitroot: repo }) };
    });

    when('[t0] the roles are read', () => {
      then(
        'the unreadable mods path arms the stop sweep, so the stop names it until cured (C13)',
        () => {
          expect(scene.result.errors).toEqual([]);
          expect(
            scene.result.roles.map((role) => [role.repo, role.slug]),
          ).toEqual([['.this', 'any']]);
        },
      );
    });
  });

  given('[case9] a role mod beside a budgeted .this role', () => {
    const scene = useBeforeAll(async () => {
      const repo = genRepoWithRoleBoots({
        slug: 'repo-this-hooks-mods-budgeted',
        roles: { tuner: BOOT_YML_BUDGETED },
      });
      genSampleFileTree({
        dir: join(repo, '.agent', 'repo=.mods', 'role=surfer'),
        files: { 'boot.yml': 'of: test/surfer@1.0.0\n' },
      });
      return { result: getAllRepoThisRolesWithHooks({ gitroot: repo }) };
    });

    when('[t0] the roles are read', () => {
      then(
        'the budget carrier carries the one sweep; the mod adds no second',
        () => {
          expect(
            scene.result.roles.map((role) => [role.repo, role.slug]),
          ).toEqual([['.this', 'tuner']]);
          expect(scene.result.roles[0]?.hooks?.onBrain).toEqual({
            onStop: [
              { command: REPO_THIS_BUDGET_HOOK_COMMAND, timeout: 'PT60S' },
            ],
          });
        },
      );
    });
  });

  given('[case10] a repo with clones, and no budget and no mod', () => {
    const scene = useBeforeAll(async () => {
      const repo = genTempDir({ slug: 'repo-this-hooks-cloned' });
      mkdirSync(
        join(
          repo,
          '.agent',
          '.actors',
          'actor.via.hash=abc',
          'clones',
          'serial=abc',
        ),
        { recursive: true },
      );
      return { result: getAllRepoThisRolesWithHooks({ gitroot: repo }) };
    });

    when('[t0] the roles are read', () => {
      then(
        'the clones arm the one stop sweep, carried by role=any, so the drift notice rides it',
        () => {
          expect(scene.result.errors).toEqual([]);
          expect(scene.result.isCloned).toEqual(true);
          expect(scene.result.roles).toHaveLength(1);
          expect(scene.result.roles.at(0)?.repo).toEqual('.this');
          expect(scene.result.roles.at(0)?.slug).toEqual('any');
          expect(scene.result.roles.at(0)?.hooks?.onBrain).toEqual({
            onStop: [
              { command: REPO_THIS_BUDGET_HOOK_COMMAND, timeout: 'PT60S' },
            ],
          });
        },
      );
    });
  });

  given('[case10.1] a repo with clones beside a budgeted role', () => {
    const scene = useBeforeAll(async () => {
      const repo = genRepoWithRoleBoots({
        slug: 'repo-this-hooks-cloned-budgeted',
        roles: { tuner: BOOT_YML_BUDGETED },
      });
      mkdirSync(
        join(
          repo,
          '.agent',
          '.actors',
          'actor.via.hash=abc',
          'clones',
          'serial=abc',
        ),
        { recursive: true },
      );
      return { result: getAllRepoThisRolesWithHooks({ gitroot: repo }) };
    });

    when('[t0] the roles are read', () => {
      then(
        'the budget carrier carries the one sweep; the clones add no second',
        () => {
          expect(scene.result.isCloned).toEqual(true);
          expect(scene.result.roles).toHaveLength(1);
          expect(scene.result.roles.at(0)?.slug).toEqual('tuner');
        },
      );
    });
  });
});
