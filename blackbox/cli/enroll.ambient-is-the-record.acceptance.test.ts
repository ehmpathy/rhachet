import { MalfunctionError } from 'helpful-errors';
import { genTempDir, given, then, useBeforeAll, useThen, when } from 'test-fns';

import { getOneFixtureRecordRoles } from '@/blackbox/.test/infra/getOneFixtureRecordRoles';
import { invokeRhachetCliBinary } from '@/blackbox/.test/infra/invokeRhachetCliBinary';
import {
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
 * .what = the roles an actor's actor.json records
 */
const getOneActorRecordRoles = (input: { actorDir: string }): string[] =>
  (
    JSON.parse(readFileSync(join(input.actorDir, 'actor.json'), 'utf-8')) as {
      roles: string[];
    }
  ).roles;

/**
 * .what = every Stop hook an actor's settings.of.repo.json holds, as `{ author, command }`
 * .why = the hook sync and the enroll guard both key on `author`; the author of each hook is
 *   what decides whether a clone of that actor is refused (requirement case 9)
 * .note = the claude adapter nests each hook: `Stop: [{ matcher, hooks: [{ command, author }] }]`
 */
const getAllHooksStop = (input: {
  settings: string;
}): Array<{ author: string | null; command: string }> =>
  (
    (
      JSON.parse(input.settings) as {
        hooks?: {
          Stop?: Array<{ hooks: Array<{ command: string; author?: string }> }>;
        };
      }
    ).hooks?.Stop ?? []
  ).flatMap((entry) =>
    entry.hooks.map((hook) => ({
      author: hook.author ?? null,
      command: hook.command,
    })),
  );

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
          throw new MalfunctionError('no delta actor was minted', { dir });
        expect(getOneActorRecordRoles({ actorDir })).toEqual([
          'any',
          'mechanic',
          'persona.carol',
        ]);
      });

      then('the delta actor boots the lens, beside any and mechanic', () => {
        const actorDir = getOneHashActorDirOrNull({ dir });
        if (!actorDir)
          throw new MalfunctionError('no delta actor was minted', { dir });
        const { boot } = getOneActorBrainFiles({ actorDir });
        expect(boot).toContain('role=persona.carol/');
        expect(boot).toContain('repo=.this/role=any/briefs/brief.any.md');
        expect(boot).toContain('role=mechanic/');
      });

      then('the repo actor still boots no lens', () => {
        expect(getOneRepoActorBoot({ dir })).not.toContain('role=persona.carol/');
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

      then('the budget hook in the repo actor settings is credited to any, not alpha', () => {
        expect(run.status).toEqual(0);
        const { settings } = getOneActorBrainFiles({
          actorDir: join(dir, '.agent', '.actors', 'actor.via.repo=ambient'),
        });
        const stops = getAllHooksStop({ settings });
        expect(stops).toContainEqual({
          author: 'repo=.this/role=any',
          command:
            './node_modules/.bin/rhachet roles cost --all --when hook.onStop',
        });
        expect(stops.map((one) => one.author)).not.toContain(
          'repo=.this/role=alpha',
        );
        expect(
          stops.filter((one) => one.author?.startsWith('repo=.this/')),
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
});
