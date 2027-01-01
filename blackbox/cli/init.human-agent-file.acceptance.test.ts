import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import {
  asSnapshotSafe,
  invokeRhachetCliBinary,
} from '@/blackbox/.test/infra/invokeRhachetCliBinary';
import { setupRoleFixtureRepo } from '@/blackbox/.test/infra/roleFixtureRepo';
import { setupStubBrainPath } from '@/blackbox/.test/infra/setupStubBrainPath';

const BRAIN_DIR = '.agent/.actors/actor.via.repo=ambient/brain/.claude';
const HUMAN_FILE_CONTENT = '---\nname: ambient\n---\nmy own agent, by the name of the actor\n';

/**
 * .what = a file of the human's own at the name of the repo actor, met by init and then a bare enroll
 * .why = a file a clone can move is content: it is set aside, it says so once, and the clone is still
 *   born (`rule.forbid.content-checks-that-halt-enroll`). the human's file is never lost, and no key
 *   points at it
 */
describe('a file of the human own under agents/, by the name of the repo actor', () => {
  given('[case1] a repo with a role, and the human file in place before init', () => {
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'human-agent-file' });
      const home = genTempDir({ slug: 'human-agent-file-home' });
      setupRoleFixtureRepo({ dir });
      mkdirSync(join(dir, BRAIN_DIR, 'agents'), { recursive: true });
      writeFileSync(join(dir, BRAIN_DIR, 'agents', 'ambient.md'), HUMAN_FILE_CONTENT);
      const init = invokeRhachetCliBinary({
        args: ['init', '--roles', 'architect'],
        cwd: dir,
        logOnError: false,
      });
      const enroll = invokeRhachetCliBinary({
        args: ['enroll', 'claude'],
        cwd: dir,
        env: { PATH: setupStubBrainPath({ dir }), HOME: home },
        logOnError: false,
      });
      return { dir, init, enroll };
    });

    when('[t0] rhx init runs', () => {
      then('it exits 0, and the report says the file is kept', () => {
        expect(scene.init.status).toEqual(0);
        expect(scene.init.stdout).toContain('kept — it is a file of yours');
        expect(asSnapshotSafe(scene.init.stdout)).toMatchSnapshot();
      });

      then('the file of the human is as it was written', () => {
        expect(
          readFileSync(join(scene.dir, BRAIN_DIR, 'agents', 'ambient.md'), 'utf8'),
        ).toEqual(HUMAN_FILE_CONTENT);
      });

      then('no agent key points at it', () => {
        const pathToSettings = join(scene.dir, BRAIN_DIR, 'settings.of.repo.json');
        const settings = existsSync(pathToSettings)
          ? JSON.parse(readFileSync(pathToSettings, 'utf8'))
          : {};
        expect(settings.agent).toBeUndefined();
        expect(settings.permissions?.deny ?? []).not.toContain('Agent(ambient)');
      });
    });

    when('[t1] a bare rhx enroll runs after it', () => {
      then('the clone is born: it exits 0', () => {
        expect(scene.enroll.status).toEqual(0);
      });

      then('one receipt says the file is kept', () => {
        expect(scene.enroll.stderr).toContain('👉 agents/ambient.md is a file of yours');
        expect(asSnapshotSafe(scene.enroll.stderr)).toMatchSnapshot();
      });

      then('the file of the human is still as it was written', () => {
        expect(
          readFileSync(join(scene.dir, BRAIN_DIR, 'agents', 'ambient.md'), 'utf8'),
        ).toEqual(HUMAN_FILE_CONTENT);
      });
    });
  });
});
