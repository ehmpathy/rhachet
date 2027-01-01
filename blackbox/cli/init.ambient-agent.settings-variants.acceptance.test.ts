import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { setupRoleFixtureRepo } from '@/blackbox/.test/infra/roleFixtureRepo';
import {
  asSnapshotSafe,
  invokeRhachetCliBinary,
} from '@/blackbox/.test/infra/invokeRhachetCliBinary';

const BRAIN_DIR = '.agent/.actors/actor.via.repo=ambient/brain/.claude';

/**
 * .what = a repo with a role, its repo settings seeded, then `rhx init` through the built cli
 * .why = each variant of a human's settings file needs the same setup, run once per case
 */
const initWithSettings = (input: { slug: string; settings: string }) => {
  const dir = genTempDir({ slug: input.slug });
  setupRoleFixtureRepo({ dir });
  mkdirSync(join(dir, BRAIN_DIR), { recursive: true });
  writeFileSync(join(dir, BRAIN_DIR, 'settings.of.repo.json'), input.settings);
  const result = invokeRhachetCliBinary({
    args: ['init', '--roles', 'architect'],
    cwd: dir,
    logOnError: false,
  });
  return { dir, result };
};

/**
 * .what = the init output of each settings variant the ambient agent meets
 * .why = a human reads these frames, so each is snapshot (rule.require.contract-snapshot-exhaustiveness)
 */
describe('rhx init, ambient agent, settings variants', () => {
  given('[case1] the repo settings name an agent of the human own', () => {
    const scene = useBeforeAll(async () =>
      initWithSettings({
        slug: 'ambient-agent-replaced',
        settings: JSON.stringify({ agent: 'reviewer' }),
      }),
    );

    when('[t0] rhx init runs', () => {
      then('it exits 0 and the report names the replaced agent', () => {
        expect(scene.result.status).toEqual(0);
        expect(scene.result.stdout).toContain('agent reviewer replaced by ambient');
      });

      then('the tracked key now names ambient', () => {
        const settings = JSON.parse(
          readFileSync(join(scene.dir, BRAIN_DIR, 'settings.of.repo.json'), 'utf8'),
        );
        expect(settings.agent).toEqual('ambient');
      });

      then('the init stdout matches its snapshot', () => {
        expect(asSnapshotSafe(scene.result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case2] permissions.deny is not a list', () => {
    const scene = useBeforeAll(async () =>
      initWithSettings({
        slug: 'ambient-agent-deny-bad',
        settings: JSON.stringify({ permissions: { deny: 'Bash(rm:*)' } }),
      }),
    );

    when('[t0] rhx init runs', () => {
      then('it refuses, and the refusal names the field', () => {
        expect(scene.result.status).toEqual(2);
        expect(scene.result.stderr).toContain('permissions.deny');
      });

      then('the init stderr matches its snapshot', () => {
        expect(asSnapshotSafe(scene.result.stderr)).toMatchSnapshot();
      });
    });
  });

  given('[case3] permissions is not an object', () => {
    const scene = useBeforeAll(async () =>
      initWithSettings({
        slug: 'ambient-agent-permissions-bad',
        settings: JSON.stringify({ permissions: ['Bash(rm:*)'] }),
      }),
    );

    when('[t0] rhx init runs', () => {
      then('it refuses, and the refusal names the field', () => {
        expect(scene.result.status).toEqual(2);
        expect(scene.result.stderr).toContain('permissions');
      });

      then('the init stderr matches its snapshot', () => {
        expect(asSnapshotSafe(scene.result.stderr)).toMatchSnapshot();
      });
    });
  });

  // a top-level non-object settings file never reaches the ambient step through the cli: the
  // layout sync replaces it first. that refusal is proven at the procedure, in its integration test
});
