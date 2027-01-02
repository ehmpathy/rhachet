import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { genSampleFileTree } from '@src/.test/assets/genSampleFileTree';

import { join } from 'node:path';
import { getAllActorsWithHookRules } from './getAllActorsWithHookRules';

const ACTOR = JSON.stringify({ brain: 'anthropic/claude/code', roles: [] });

describe('getAllActorsWithHookRules', () => {
  given(
    '[case1] one actor whose manifest can’t be read, and one with none',
    () => {
      const scene = useBeforeAll(async () => {
        const repoPath = genTempDir({
          slug: 'actors-with-hook-rules',
          git: true,
        });
        genSampleFileTree({
          dir: join(repoPath, '.agent', '.actors'),
          files: {
            'actor.via.slug=surfer/brain/.claude/hooks.dispatch.manifest':
              'no manifest at all\n',
            'actor.via.slug=surfer/actor.json': ACTOR,
            'actor.via.slug=shaper/actor.json': ACTOR,
          },
        });
        return { actors: await getAllActorsWithHookRules({ repoPath }) };
      });

      when('[t0] the actors with a rule are asked for', () => {
        then('the unread one is among them, and the other is not', () => {
          expect(scene.actors.flatMap(({ exid }) => [exid])).toEqual([
            'slug=surfer',
          ]);
        });
      });
    },
  );
});
