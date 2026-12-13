import { MalfunctionError } from 'helpful-errors';
import { genTempDir, given, then, useBeforeAll, useThen, when } from 'test-fns';

import { getAllHookDispatchManifestRows } from '@/blackbox/.test/infra/getAllHookDispatchManifestRows';
import { getOneFixtureRecordRoles } from '@/blackbox/.test/infra/getOneFixtureRecordRoles';
import { invokeRhachetCliBinary } from '@/blackbox/.test/infra/invokeRhachetCliBinary';
import {
  getOneIsRoleLinked,
  getOneRepoActorBoot,
  setupRepoThisRoles,
  setupRoleFixtureRepo,
} from '@/blackbox/.test/infra/roleFixtureRepo';
import { setupStubBrainPath } from '@/blackbox/.test/infra/setupStubBrainPath';

import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = the one hash actor dir an enroll minted, or null when it landed in the repo actor
 * .why = a bare enroll lands in the repo actor; a `--roles` delta mints one hash actor. more
 *   than one means the case enrolled twice, which fails loud
 */
const getOneHashActorDirOrNull = (input: { dir: string }): string | null => {
  const actorsRoot = join(input.dir, '.agent', '.actors');
  const hashDirs = readdirSync(actorsRoot).filter((name) =>
    name.startsWith('actor.via.hash='),
  );
  if (hashDirs.length > 1)
    throw new MalfunctionError('more than one hash actor was authored', {
      actorsRoot,
      hashDirs,
      hint: 'each case enrolls one roleset in a fresh temp repo',
    });
  return hashDirs[0] ? join(actorsRoot, hashDirs[0]) : null;
};

/**
 * .what = the boot.md and settings.of.repo.json of one actor's brain dir
 */
const getOneActorBrainFiles = (input: {
  actorDir: string;
}): { boot: string; settings: string } => {
  const brainDir = join(input.actorDir, 'brain', '.claude');
  return {
    boot: readFileSync(join(brainDir, 'boot.md'), 'utf-8'),
    settings: readFileSync(join(brainDir, 'settings.of.repo.json'), 'utf-8'),
  };
};

/**
 * .what = each role root a boot renders, as `repo=<x>/role=<y>`, once each, in order of first use
 * .why = the role set a session boots, in the form a human scans; a snapshot of it locks which
 *   roles boot without the brief bodies, which vary with each role package
 */
const asBootRoleRoots = (input: { boot: string }): string[] => [
  ...new Set(
    [...input.boot.matchAll(/\.agent\/(repo=[^/]+\/role=[^/"]+)\//g)].flatMap(
      (match) => (match[1] ? [match[1]] : []),
    ),
  ),
];

/**
 * .what = the roles an actor's actor.json records
 */
const getOneActorRecordRoles = (input: { actorDir: string }): string[] =>
  (
    JSON.parse(readFileSync(join(input.actorDir, 'actor.json'), 'utf-8')) as {
      roles: string[];
    }
  ).roles;

/**
 * .what = the repo actor's brain dir, where its dispatch manifest sits
 * .why = each role hook is a manifest row there, keyed on `author`; the author of each row is
 *   what decides whether a clone of that actor is refused (requirement case 9)
 */
const getOneRepoActorClaudeDir = (input: { dir: string }): string =>
  join(input.dir, '.agent', '.actors', 'actor.via.repo=ambient', 'brain', '.claude');

/**
 * .what = declares the claude brain package in the fixture's package.json
 * .why = the hook sync writes only for a brain the repo declares; `setupRoleFixtureRepo`
 *   declares role packages alone, so no hook would land in the repo actor's settings
 */
const setupFixtureClaudeBrain = (input: { dir: string }): void => {
  const pathToPackage = join(input.dir, 'package.json');
  const pkg = JSON.parse(readFileSync(pathToPackage, 'utf-8')) as {
    dependencies: Record<string, string>;
  };
  writeFileSync(
    pathToPackage,
    JSON.stringify(
      {
        ...pkg,
        dependencies: { ...pkg.dependencies, 'rhachet-brains-anthropic': '*' },
      },
      null,
      2,
    ),
  );
};

/**
 * .what = blackbox acceptance for "a bare enroll boots the record, never a lens"
 * .why = the wish: among `.this` roles only `any` is ambient, every linked `.this` role stays
 *   enrollable by name, and the hook sync follows the ambient set. these cases prove each at
 *   the cli, through a stub `claude` that exits 0, so the authored brain dir is the readout
 *
 * .note = vision cases 1, 2, and 4. cases 3 and 5 live in `init.repo-actor-record`
 */
describe('rhx enroll — the ambient set is the repo actor record (acceptance)', () => {
  given('[case1] a repo with a lens beside any (vision case 1)', () => {
    const dir = genTempDir({ slug: 'enroll-ambient-bare' });
    const scene = useBeforeAll(async () => {
      setupRoleFixtureRepo({ dir });
      setupRepoThisRoles({ dir, slugs: ['any', 'persona.carol'] });
      invokeRhachetCliBinary({ args: ['init', '--roles', 'mechanic'], cwd: dir });
      return { stubPath: setupStubBrainPath({ dir }) };
    });

    when('[t0] a bare `enroll claude`', () => {
      const run = useThen('exits 0', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude'],
          cwd: dir,
          env: { PATH: scene.stubPath },
          logOnError: false,
        }),
      );

      then('it lands in the repo actor and mints no hash actor', () => {
        expect(run.status).toEqual(0);
        expect(getOneHashActorDirOrNull({ dir })).toBeNull();
      });

      then('the session boots any and the package role, never the lens', () => {
        const boot = getOneRepoActorBoot({ dir });
        expect(boot).toContain('repo=.this/role=any/briefs/brief.any.md');
        expect(boot).toContain('role=mechanic/');
        expect(boot).not.toContain('role=persona.carol/');
      });

      then('the record and the boot name the same set', () => {
        expect(getOneFixtureRecordRoles({ dir })).toEqual(['any', 'mechanic']);
      });

      then('the role set the session boots is locked', () => {
        expect({
          record: getOneFixtureRecordRoles({ dir }),
          bootRoleRoots: asBootRoleRoots({ boot: getOneRepoActorBoot({ dir }) }),
        }).toMatchSnapshot();
      });
    });
  });

  given('[case2] a lens enrolled by name (vision case 2)', () => {
    const dir = genTempDir({ slug: 'enroll-ambient-plus-lens' });
    const scene = useBeforeAll(async () => {
      setupRoleFixtureRepo({ dir });
      setupRepoThisRoles({ dir, slugs: ['any', 'persona.carol'] });
      invokeRhachetCliBinary({ args: ['init', '--roles', 'mechanic'], cwd: dir });
      return { stubPath: setupStubBrainPath({ dir }) };
    });

    when('[t0] `enroll claude --roles +persona.carol`', () => {
      const run = useThen('exits 0', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '+persona.carol'],
          cwd: dir,
          env: { PATH: scene.stubPath },
          logOnError: false,
        }),
      );

      then('a delta actor is minted, apart from the repo actor', () => {
        expect(run.status).toEqual(0);
        expect(getOneHashActorDirOrNull({ dir })).not.toBeNull();
      });

      then('the delta actor records the ambient set plus the lens', () => {
        const actorDir = getOneHashActorDirOrNull({ dir });
        if (!actorDir)
          throw new MalfunctionError('no delta actor was minted', {
            dir,
            hint: 'read the enroll stderr above; the fixture must link the roles the enroll asks for',
          });
        expect(getOneActorRecordRoles({ actorDir })).toEqual([
          'any',
          'mechanic',
          'persona.carol',
        ]);
      });

      then('the delta actor boots the lens, beside any and mechanic', () => {
        const actorDir = getOneHashActorDirOrNull({ dir });
        if (!actorDir)
          throw new MalfunctionError('no delta actor was minted', {
            dir,
            hint: 'read the enroll stderr above; the fixture must link the roles the enroll asks for',
          });
        const { boot } = getOneActorBrainFiles({ actorDir });
        expect(boot).toContain('role=persona.carol/');
        expect(boot).toContain('repo=.this/role=any/briefs/brief.any.md');
        expect(boot).toContain('role=mechanic/');
      });

      then('the repo actor still boots no lens', () => {
        expect(getOneRepoActorBoot({ dir })).not.toContain('role=persona.carol/');
      });

      then('the role set each actor boots is locked', () => {
        const actorDir = getOneHashActorDirOrNull({ dir });
        if (!actorDir)
          throw new MalfunctionError('no delta actor was minted', {
            dir,
            hint: 'read the enroll stderr above; the fixture must link the roles the enroll asks for',
          });
        expect({
          deltaActor: {
            record: getOneActorRecordRoles({ actorDir }),
            bootRoleRoots: asBootRoleRoots({ boot: getOneActorBrainFiles({ actorDir }).boot }),
          },
          repoActor: {
            bootRoleRoots: asBootRoleRoots({ boot: getOneRepoActorBoot({ dir }) }),
          },
        }).toMatchSnapshot();
      });
    });
  });

  given('[case3] a lens and any both declare a budget (vision case 4)', () => {
    const dir = genTempDir({ slug: 'enroll-ambient-budget' });
    const scene = useBeforeAll(async () => {
      setupRoleFixtureRepo({ dir });
      setupFixtureClaudeBrain({ dir });
      // `alpha` sorts before `any`, so a carrier picked by name alone would be alpha
      setupRepoThisRoles({ dir, slugs: ['alpha', 'any'] });
      return { stubPath: setupStubBrainPath({ dir }) };
    });

    when('[t0] `rhx init --roles mechanic`', () => {
      const run = useThen('exits 0', () =>
        invokeRhachetCliBinary({
          args: ['init', '--roles', 'mechanic'],
          cwd: dir,
          logOnError: false,
        }),
      );

      then('the budget hook in the repo actor manifest is credited to any, not alpha', async () => {
        expect(run.status).toEqual(0);
        const stops = (
          await getAllHookDispatchManifestRows({
            claudeDir: getOneRepoActorClaudeDir({ dir }),
          })
        )
          .filter((row) => row.event === 'Stop')
          .map((row) => ({ author: row.author, command: row.command }));
        expect(stops).toContainEqual({
          author: 'repo=.this/role=any',
          command:
            './node_modules/.bin/rhachet roles cost --all --when hook.onStop',
        });
        expect(stops.map((one) => one.author)).not.toContain(
          'repo=.this/role=alpha',
        );
        expect(
          stops.filter((one) => one.author.startsWith('repo=.this/')),
        ).toMatchSnapshot();
      });
    });

    when('[t1] a bare `enroll claude`', () => {
      const run = useThen('exits 0', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude'],
          cwd: dir,
          env: { PATH: scene.stubPath },
          logOnError: false,
        }),
      );

      then('the enroll is not refused for a hook of an unenrolled role', () => {
        expect(run.status).toEqual(0);
        expect(run.stderr).not.toContain('ConstraintError');
        expect(
          existsSync(
            join(
              dir,
              '.agent',
              '.actors',
              'actor.via.repo=ambient',
              'brain',
              '.claude',
              'boot.md',
            ),
          ),
        ).toBe(true);
      });
    });
  });

  /**
   * .why = the `.this` stop sweep (`roles cost --all --when hook.onStop`) is credited to its
   *   carrier `any`. a seat that lacks `any` must neither be handed that sweep by its render nor
   *   be refused it by its guard: the two read one roster (the shape ehmpathy/rhachet#941 names)
   * .note = a guard, not a #941 clamp: main renders and guards this seat the same way
   */
  given('[case4] a repo with a clone, and a seat that lacks the sweep carrier', () => {
    const dir = genTempDir({ slug: 'enroll-ambient-clone-armed-sweep' });
    const scene = useBeforeAll(async () => {
      setupRoleFixtureRepo({ dir });
      setupFixtureClaudeBrain({ dir });
      setupRepoThisRoles({ dir, slugs: ['any'] });
      invokeRhachetCliBinary({ args: ['init', '--roles', 'mechanic'], cwd: dir });
      const stubPath = setupStubBrainPath({ dir });
      // a first clone, so the repo has a clone dir and the sweep rides every seat
      invokeRhachetCliBinary({
        args: ['enroll', 'claude'],
        cwd: dir,
        env: { PATH: stubPath },
      });
      return { stubPath };
    });

    when('[t0] `enroll claude --roles -any --resume <session>`', () => {
      const run = useThen('it runs', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '-any', '--resume', 'a1b2c3d4'],
          cwd: dir,
          env: { PATH: scene.stubPath },
          logOnError: false,
        }),
      );

      then('the seat lacks any, and its render hands it no sweep of any', async () => {
        const actorDir = getOneHashActorDirOrNull({ dir });
        if (!actorDir)
          throw new MalfunctionError('no delta actor was minted', {
            dir,
            stderr: run.stderr,
            hint: 'read the stderr in this error; the fixture must link the roles the enroll asks for',
          });
        expect(getOneActorRecordRoles({ actorDir })).not.toContain('any');
        const sweeps = (
          await getAllHookDispatchManifestRows({
            claudeDir: join(actorDir, 'brain', '.claude'),
          })
        )
          .filter((entry) => entry.author === 'repo=.this/role=any')
          .map((entry) => ({ event: entry.event, command: entry.command }));
        expect(sweeps).toEqual([]);
      });

      then('the repo actor, which carries any, has the sweep', async () => {
        const sweeps = (
          await getAllHookDispatchManifestRows({
            claudeDir: getOneRepoActorClaudeDir({ dir }),
          })
        ).filter((entry) => entry.author === 'repo=.this/role=any');
        expect(sweeps.length).toEqual(1);
      });

      then('the resume is not refused', () => {
        expect(run.stderr).not.toContain('not enrolled in');
        expect(run.status).toEqual(0);
      });
    });
  });

  /**
   * .why = the scene of ehmpathy/rhachet#941: a record in 1.53.0's shape lacks two roles the tree
   *   links (achiever, telepath, each with hooks), and a resume must not be refused for them.
   *   here the render and the check read one roster, the record
   * .note = a guard, not a red-before clamp: this suite, run against the published 1.53.0 and
   *   1.55.1 (`rhx rhachet.at.release --version <x> --scope 'enroll.ambient-is-the-record'`),
   *   and a probe against 1.55.2, also resume (2026-12-13). those releases read the roster from
   *   the links, and with no `actors.yml` a fixture's links and rendered hooks always agree
   */
  given('[case5] a record from 1.53.0 that lacks two linked roles with hooks (#941)', () => {
    const dir = genTempDir({ slug: 'enroll-ambient-stale-record-941' });
    const scene = useBeforeAll(async () => {
      setupRoleFixtureRepo({ dir });
      setupFixtureClaudeBrain({ dir });
      setupRepoThisRoles({ dir, slugs: ['any'] });
      invokeRhachetCliBinary({
        args: ['init', '--roles', 'mechanic', 'driver', 'reviewer', 'achiever', 'telepath'],
        cwd: dir,
      });
      // the record as 1.53.0 wrote it: no rolesCurated, and no achiever or telepath
      writeFileSync(
        join(dir, '.agent', '.actors', 'actor.via.repo=ambient', 'actor.json'),
        JSON.stringify({
          schemaVersion: 1,
          brain: 'claude',
          roles: ['any', 'driver', 'mechanic', 'reviewer'],
          rolesDelta: null,
        }),
      );
      const stubPath = setupStubBrainPath({ dir });
      return { stubPath };
    });

    when('[t0] `enroll claude --roles -reviewer --resume <session>`', () => {
      const run = useThen('it runs', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '-reviewer', '--resume', 'a1b2c3d4'],
          cwd: dir,
          env: { PATH: scene.stubPath },
          logOnError: false,
        }),
      );

      then('the resume is not refused for a hook of a linked, unrecorded role', () => {
        expect(run.stderr).not.toContain('not enrolled in');
        expect(run.status).toEqual(0);
      });
    });
  });

  /**
   * .why = the shape #941 reports: every linked role's hooks are synced into the repo actor's
   *   settings, the record lacks two of them, and the resume adds only roles already ambient, so
   *   the enroll lands on the repo actor itself
   * .note = a guard too: green on 1.53.0 and 1.55.1 as well (2026-12-13), for the reason [case5]
   *   names
   */
  given('[case5.1] hooks synced for every linked role, a stale record, a no-op resume (#941)', () => {
    const dir = genTempDir({ slug: 'enroll-ambient-stale-record-941-noop' });
    const scene = useBeforeAll(async () => {
      setupRoleFixtureRepo({ dir });
      setupFixtureClaudeBrain({ dir });
      setupRepoThisRoles({ dir, slugs: ['any'] });
      invokeRhachetCliBinary({
        args: [
          'init',
          '--hooks',
          '--roles',
          'mechanic',
          'driver',
          'reviewer',
          'achiever',
          'telepath',
        ],
        cwd: dir,
      });
      // the record as 1.53.0 wrote it: no rolesCurated, and no achiever or telepath
      writeFileSync(
        join(dir, '.agent', '.actors', 'actor.via.repo=ambient', 'actor.json'),
        JSON.stringify({
          schemaVersion: 1,
          brain: 'claude',
          roles: ['any', 'driver', 'mechanic', 'reviewer'],
          rolesDelta: null,
        }),
      );
      const stubPath = setupStubBrainPath({ dir });
      return { stubPath };
    });

    when('[t0] `enroll claude --roles +driver,+mechanic --resume <session>`', () => {
      const run = useThen('it runs', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '+driver,+mechanic', '--resume', 'a1b2c3d4'],
          cwd: dir,
          env: { PATH: scene.stubPath },
          logOnError: false,
        }),
      );

      then('the resume is not refused for a hook its own render wrote', () => {
        expect(run.stderr).not.toContain('not enrolled in');
        expect(run.status).toEqual(0);
      });
    });
  });

  /**
   * .why = the clamp of #941: two rosters disagreed. the record lacks two package roles the tree
   *   links, while the hooks were rendered for every linked role. the cure: a package role is
   *   ambient whenever it is linked (`asAmbientRoleRefs`), so the roster the check reads and the
   *   links the render reads agree, before any init. the bare init that `prepare:rhachet` runs
   *   then records both
   * .note = the record is curated, the shape init writes, so the narrow is the record's alone: a
   *   1.53.0 record carries no `rolesCurated` and reads as its seed ([case5.1])
   * .note = red before the cure: with `asAmbientRoleRefs` gated on the record for package roles
   *   too, [t0] is refused for the four achiever and telepath hooks (2026-12-13)
   */
  given('[case5.2] a record that lacks two linked roles, hooks rendered for all, then the bare init (#941)', () => {
    const dir = genTempDir({ slug: 'enroll-ambient-two-rosters-941' });
    const scene = useBeforeAll(async () => {
      setupRoleFixtureRepo({ dir });
      setupFixtureClaudeBrain({ dir });
      setupRepoThisRoles({ dir, slugs: ['any'] });
      invokeRhachetCliBinary({
        args: ['init', '--hooks', '--roles', 'mechanic', 'driver', 'reviewer', 'achiever', 'telepath'],
        cwd: dir,
      });
      // the stale shape, by hand: a curated record that lacks two roles the tree links and has
      //   hooks for
      writeFileSync(
        join(dir, '.agent', '.actors', 'actor.via.repo=ambient', 'actor.json'),
        JSON.stringify({
          schemaVersion: 1,
          brain: 'claude',
          roles: ['any', 'driver', 'mechanic', 'reviewer'],
          rolesDelta: null,
          rolesCurated: true,
        }),
      );
      return { stubPath: setupStubBrainPath({ dir }) };
    });

    when('[t0] `enroll claude --roles +driver,+mechanic --resume <session>`, before the init', () => {
      const run = useThen('it runs', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '+driver,+mechanic', '--resume', 'a1b2c3d4'],
          cwd: dir,
          env: { PATH: scene.stubPath },
          logOnError: false,
        }),
      );

      then('the resume is not refused for the hooks of the two linked roles the record lacks', () => {
        expect(run.stderr).not.toContain('not enrolled in');
        expect(run.status).toEqual(0);
      });
    });

    when('[t1] the bare `init` that `prepare:rhachet` runs, then the same resume', () => {
      const run = useThen('it runs', () => {
        const init = invokeRhachetCliBinary({ args: ['init'], cwd: dir });
        const resume = invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '+driver,+mechanic', '--resume', 'a1b2c3d4'],
          cwd: dir,
          env: { PATH: scene.stubPath },
          logOnError: false,
        });
        return { init, resume, recordRoles: getOneFixtureRecordRoles({ dir }) };
      });

      then('the init exits 0, and the record gains both linked roles', () => {
        expect(run.init.status).toEqual(0);
        expect(run.recordRoles).toEqual(expect.arrayContaining(['achiever', 'telepath']));
      });

      then('the resume is not refused', () => {
        expect(run.resume.stderr).not.toContain('not enrolled in');
        expect(run.resume.status).toEqual(0);
      });
    });
  });
});
