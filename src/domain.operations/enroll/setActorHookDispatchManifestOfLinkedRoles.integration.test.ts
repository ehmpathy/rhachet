import { MalfunctionError } from 'helpful-errors';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { BrainHook } from '@src/domain.objects/BrainHook';
import { getHookDispatchManifestPathOfBrainDir } from '@src/domain.operations/brains/dispatch/getHookDispatchManifestPathOfBrainDir';
import { getOneHookDispatchManifest } from '@src/domain.operations/brains/dispatch/getOneHookDispatchManifest';
import { asBrainCliConfigFaultLines } from '@src/domain.operations/enroll/asBrainCliConfigFaultLines';
import type { HooksOfLinkedRole } from '@src/domain.operations/init/hooks/getAllHooksOfLinkedRolesForClaudeCode';

import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setActorHookDispatchManifestOfLinkedRoles } from './setActorHookDispatchManifestOfLinkedRoles';

const SURFER = 'repo=surfschool/role=surfer';
const DIVER = 'repo=reefschool/role=diver';
const OWN = 'repo=.this/role=any';

/**
 * .what = one linked role, whole unless it says else, with one hook per command
 */
const asLinked = (input: {
  author: string;
  read?: HooksOfLinkedRole['read'];
  commands: string[];
  matcher?: string;
}): HooksOfLinkedRole => ({
  author: input.author,
  read: input.read ?? 'whole',
  hooks: input.commands.flatMap((command) => [
    new BrainHook({
      author: input.author,
      event: 'onTool',
      command,
      timeout: 'PT5S',
      ...(input.matcher && { filter: { what: input.matcher } }),
    }),
  ]),
});

/**
 * .what = a repo with a repo actor and one other, and a way to derive either from what roles declare
 */
const genScene = (input: { slug: string }) => {
  const repoPath = genTempDir({ slug: input.slug });
  const brainDirOf = {
    repo: join(repoPath, '.agent/.actors/actor.via.repo=ambient/brain/.claude'),
    peer: join(repoPath, '.agent/.actors/actor.via.slug=peer/brain/.claude'),
  };
  for (const dir of Object.values(brainDirOf))
    mkdirSync(dir, { recursive: true });
  const derive = async (one: {
    of: keyof typeof brainDirOf;
    by?: 'init' | 'enroll';
    linked: HooksOfLinkedRole[] | null;
    faults?: { author: string; error: Error }[];
    settings?: Parameters<
      typeof setActorHookDispatchManifestOfLinkedRoles
    >[0]['settings'];
  }) => {
    const path = getHookDispatchManifestPathOfBrainDir({
      brainDir: brainDirOf[one.of],
    });
    const { settings, faults } =
      await setActorHookDispatchManifestOfLinkedRoles({
        by: one.by ?? 'init',
        union: one.linked && { roles: one.linked, faults: one.faults ?? [] },
        settings: one.settings ?? {},
        roles: ['surfer', 'diver', 'any'],
        repoPath,
        repoActorBrainDir: brainDirOf.repo,
        actorBrainDir: brainDirOf[one.of],
        isArmedByMods: false,
      });
    const manifest = existsSync(path)
      ? await getOneHookDispatchManifest({ path })
      : null;
    return {
      settings,
      sources: faults.flatMap(({ source }) => [source]),
      told: asBrainCliConfigFaultLines({ faults }).join('\n'),
      path,
      commands: manifest?.rules.flatMap(({ command }) => [command]) ?? null,
    };
  };
  return { repoPath, derive };
};

describe('setActorHookDispatchManifestOfLinkedRoles', () => {
  given('[case1] an actor with no manifest yet', () => {
    when('[t0] no role of it declares a hook', () => {
      const result = useBeforeAll(async () =>
        genScene({ slug: 'actor-manifest-none' }).derive({
          of: 'peer',
          linked: [],
        }),
      );

      then('it gets no manifest, and no dispatcher', () => {
        expect(result.commands).toBeNull();
        expect(result.settings.hooks).toEqual({});
      });
    });

    when('[t1] a role of it declares one, beside a hook put in by hand', () => {
      const result = useBeforeAll(async () =>
        genScene({ slug: 'actor-manifest-first' }).derive({
          of: 'repo',
          linked: [asLinked({ author: SURFER, commands: ['echo tide'] })],
          settings: {
            hooks: {
              Stop: [
                {
                  matcher: '*',
                  hooks: [{ type: 'command', command: 'echo by hand' }],
                },
              ],
            },
          },
        }),
      );

      then('its manifest has the rule, and its settings name its own', () => {
        expect(result.commands).toEqual(['echo tide']);
        expect(JSON.stringify(result.settings.hooks?.PreToolUse)).toContain(
          'actor.via.repo=ambient/brain/.claude/hooks.dispatch.manifest',
        );
      });

      then('the one put in by hand stays', () => {
        expect(JSON.stringify(result.settings.hooks?.Stop)).toContain(
          'echo by hand',
        );
      });
    });

    when('[t2] a role of it is unread, and the repo actor has its rule', () => {
      const result = useBeforeAll(async () => {
        const scene = genScene({ slug: 'actor-manifest-from-repo' });
        const linked = [asLinked({ author: SURFER, commands: ['echo tide'] })];
        await scene.derive({ of: 'repo', linked });
        return scene.derive({
          of: 'peer',
          by: 'enroll',
          linked: [asLinked({ author: SURFER, read: 'none', commands: [] })],
          faults: [
            { author: SURFER, error: new MalfunctionError('it will not load') },
          ],
        });
      });

      then('it takes the rule from there, and the role is told', () => {
        expect(result.commands).toEqual(['echo tide']);
        expect(result.sources).toEqual([SURFER]);
      });
    });
  });

  given('[case2] an actor with a rule of each of two roles', () => {
    const genSceneOfTwo = async (slug: string) => {
      const scene = genScene({ slug });
      await scene.derive({
        of: 'peer',
        linked: [
          asLinked({ author: SURFER, commands: ['echo tide'] }),
          asLinked({ author: DIVER, commands: ['echo reef'] }),
        ],
      });
      return scene;
    };

    when('[t0] one of the two won’t load any more', () => {
      const result = useBeforeAll(async () =>
        (await genSceneOfTwo('actor-manifest-unread')).derive({
          of: 'peer',
          linked: [
            asLinked({ author: SURFER, read: 'none', commands: [] }),
            asLinked({ author: DIVER, commands: ['echo reef', 'echo kelp'] }),
          ],
        }),
      );

      then('its rule stays, and the other role is as declared', () => {
        expect(result.commands).toEqual([
          'echo tide',
          'echo reef',
          'echo kelp',
        ]);
      });
    });

    when('[t1] one of the two is gone', () => {
      const result = useBeforeAll(async () =>
        (await genSceneOfTwo('actor-manifest-gone')).derive({
          of: 'peer',
          linked: [asLinked({ author: DIVER, commands: ['echo reef'] })],
        }),
      );

      then('its rule goes', () => {
        expect(result.commands).toEqual(['echo reef']);
      });
    });

    when('[t2] one declares a matcher that no one can read', () => {
      const result = useBeforeAll(async () =>
        (await genSceneOfTwo('actor-manifest-matcher')).derive({
          of: 'peer',
          linked: [
            asLinked({
              author: SURFER,
              commands: ['echo tide'],
              matcher: '(?=Bash)',
            }),
            asLinked({ author: DIVER, commands: ['echo reef'] }),
          ],
        }),
      );

      then('the rule it had stays, and the role is told', () => {
        expect(result.commands).toEqual(['echo tide', 'echo reef']);
        expect(result.sources).toEqual([SURFER]);
      });
    });

    when('[t3] no one can say what claude should have', () => {
      const result = useBeforeAll(async () =>
        (await genSceneOfTwo('actor-manifest-no-adapter')).derive({
          of: 'peer',
          linked: null,
        }),
      );

      then('all stays', () => {
        expect(result.commands).toEqual(['echo tide', 'echo reef']);
      });
    });

    when('[t4] a line of its manifest is one that no one can read', () => {
      const result = useBeforeAll(async () => {
        const scene = await genSceneOfTwo('actor-manifest-corrupt');
        const linked = [
          asLinked({ author: SURFER, commands: ['echo tide'] }),
          asLinked({ author: DIVER, commands: ['echo reef'] }),
        ];
        const { path } = await scene.derive({ of: 'peer', linked });
        appendFileSync(path, 'not a rule\n');
        return scene.derive({ of: 'peer', linked });
      });

      then('it is written anew, and told', () => {
        expect(result.commands).toEqual(['echo tide', 'echo reef']);
        expect(result.sources).toEqual([
          '.agent/.actors/actor.via.slug=peer/brain/.claude/hooks.dispatch.manifest',
        ]);
        expect(result.told).toContain('no one could read');
        expect(result.told).toContain('lines = 1');
        expect(result.told).toMatchSnapshot();
      });
    });
  });

  given("[case3] a rule of the repo's own role, whose mech.yml is gone", () => {
    const genSceneOfOwn = async (slug: string) => {
      const scene = genScene({ slug });
      await scene.derive({
        of: 'peer',
        linked: [asLinked({ author: OWN, commands: ['echo hello'] })],
      });
      return scene;
    };

    when('[t0] the actor is enrolled', () => {
      const result = useBeforeAll(async () =>
        (await genSceneOfOwn('actor-manifest-own-enroll')).derive({
          of: 'peer',
          by: 'enroll',
          linked: [],
        }),
      );

      then('the rule stays: only an init takes its absence as proof', () => {
        expect(result.commands).toEqual(['echo hello']);
      });
    });

    when('[t1] an init is run', () => {
      const result = useBeforeAll(async () =>
        (await genSceneOfOwn('actor-manifest-own-init')).derive({
          of: 'peer',
          by: 'init',
          linked: [],
        }),
      );

      then('the rule goes', () => {
        expect(result.commands).toEqual([]);
      });
    });

    when('[t2] the file is there, and declares the hook no more', () => {
      const result = useBeforeAll(async () => {
        const scene = await genSceneOfOwn('actor-manifest-own-there');
        const roleDir = join(scene.repoPath, '.agent/repo=.this/role=any');
        mkdirSync(roleDir, { recursive: true });
        writeFileSync(join(roleDir, 'mech.yml'), 'skills: {}\n');
        return scene.derive({ of: 'peer', by: 'enroll', linked: [] });
      });

      then('the rule goes at an enroll too', () => {
        expect(result.commands).toEqual([]);
      });
    });
  });
});
