import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { genTestTempRepo } from '@/blackbox/.test/infra/genTestTempRepo';
import {
  asSnapshotSafe,
  invokeRhachetCliBinary,
} from '@/blackbox/.test/infra/invokeRhachetCliBinary';
import { given, then, useBeforeAll, when } from 'test-fns';

/**
 * .what = proof 9: a repo with no ambient role gets no agent file and no agent key
 * .why = a plain claude there must start as stock claude; a key with no render would point at an absent agent
 */
describe('init with no ambient role', () => {
  given('[case1] a repo with no rhachet roles', () => {
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'without-roles-packages' }),
    );

    when('[t0] rhx init runs', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['init'],
          cwd: repo.path,
          logOnError: false,
        }),
      );

      then('it writes no ambient agent file', () => {
        expect(result.status).toEqual(0);
        const found = existsSync(
          join(
            repo.path,
            '.agent/.actors/actor.via.repo=ambient/brain/.claude/agents/ambient.md',
          ),
        );
        expect(found).toEqual(false);
      });

      then('its stdout matches its snapshot, with no brain block', () => {
        expect(result.stdout).not.toContain('agents/ambient.md');
        expect(asSnapshotSafe(result.stdout)).toMatchSnapshot();
      });

      then('it writes no agent key into the repo settings', () => {
        const pathToSettings = join(
          repo.path,
          '.agent/.actors/actor.via.repo=ambient/brain/.claude/settings.of.repo.json',
        );
        // a repo with no roles has no render, so no repo settings file is written, and no key can be in it
        expect(existsSync(pathToSettings)).toEqual(false);
      });
    });
  });
});
