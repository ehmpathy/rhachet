import { given, then, when } from 'test-fns';

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { asRepoMechManifestOfYaml } from './asRepoMechManifestOfYaml';

describe('asRepoMechManifestOfYaml (integration)', () => {
  given('[case1] the file of a repo that writes every part it may', () => {
    const text = readFileSync(
      join(__dirname, '../../../.test/assets/mech/repo.budget.mech.yml'),
      'utf-8',
    );

    when('[t0] it is read', () => {
      const { manifest, faults } = asRepoMechManifestOfYaml({
        text,
        file: '.agent/budget.mech.yml',
      });

      then('it is whole, with no fault', () => {
        expect(faults).toEqual([]);
        expect(manifest.triggs).toEqual({
          hook: [
            {
              source: 'hook://brain.onTool',
              budget: {
                time: { wall: 'PT2S' },
                reason: 'the brain waits on it',
              },
            },
            {
              source: 'hook://brain.onTalk',
              forbid: { reason: 'the lifecycle events do this' },
            },
          ],
        });
        expect(manifest.budget?.sum?.proc).toEqual({ width: 'TASK 24' });
        expect(manifest.budget?.per?.maximum?.time?.wall).toEqual('PT90M');
      });
    });
  });
});
