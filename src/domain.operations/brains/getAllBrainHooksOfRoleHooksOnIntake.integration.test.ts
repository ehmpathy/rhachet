import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { RoleHookOnIntake } from '@src/domain.objects/RoleHookOnIntake';
import { getAllCloneExchangeIntakeConsumersOfManifest } from '@src/domain.operations/clone/exchange/intake/getAllCloneExchangeIntakeConsumersOfManifest';

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { asHookDispatchManifestText } from './dispatch/asHookDispatchManifestText';
import { getOneHookDispatchRuleOfBrainHook } from './dispatch/getOneHookDispatchRuleOfBrainHook';
import { getAllBrainHooksOfRoleHooksOnIntake } from './getAllBrainHooksOfRoleHooksOnIntake';

describe('getAllBrainHooksOfRoleHooksOnIntake via the manifest', () => {
  given('a role that declares two intake consumers', () => {
    const scene = useBeforeAll(async () => {
      const repoPath = genTempDir({ slug: 'intake-manifest-roundtrip' });
      const hooks = getAllBrainHooksOfRoleHooksOnIntake({
        author: 'repo=demo/role=fixture',
        consumers: [
          new RoleHookOnIntake({
            slug: 'asks',
            command: 'rhx fixture.asks.sweep --when hook.onStop',
            timeout: 'PT5S',
          }),
          new RoleHookOnIntake({
            slug: 'seeds',
            command: 'rhx fixture.seeds.sweep --when hook.onStop',
            timeout: 'PT20S',
          }),
        ],
      });
      const rules = hooks.flatMap((hook) => [
        getOneHookDispatchRuleOfBrainHook({ hook, repoPath }),
      ]);
      const text = asHookDispatchManifestText({ rules });
      const manifestPath = join(repoPath, 'hooks.dispatch.manifest');
      writeFileSync(manifestPath, text);
      return { text, manifestPath };
    });

    when('[t0] the rules are written as the manifest', () => {
      then('each entry sits on Stop, with the matcher `intake:<slug>`', () => {
        const entries = scene.text
          .split('\n')
          .filter((line) => line && !line.startsWith('#'));
        expect(entries).toHaveLength(2);
        entries.forEach((entry) => expect(entry).toContain('Stop'));
        expect(scene.text).toContain('intake:asks');
        expect(scene.text).toContain('intake:seeds');
      });
    });

    when('[t1] the intake reads the manifest back', () => {
      then('it finds each consumer, with its slug, author, and timeout', () => {
        const consumers = getAllCloneExchangeIntakeConsumersOfManifest({
          manifestPath: scene.manifestPath,
        });
        expect(
          consumers.flatMap((consumer) => [
            [consumer.slug, consumer.author, consumer.timeout],
          ]),
        ).toEqual([
          ['asks', 'repo=demo/role=fixture', { seconds: 5 }],
          ['seeds', 'repo=demo/role=fixture', { seconds: 20 }],
        ]);
      });
    });
  });
});
