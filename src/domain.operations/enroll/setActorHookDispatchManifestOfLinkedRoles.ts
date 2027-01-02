import { MalfunctionError } from 'helpful-errors';

import type { ClaudeCodeSettings } from '@src/domain.operations/brains/claudeCodeSettings';
import { asSettingsWithHookDispatchers } from '@src/domain.operations/brains/dispatch/asSettingsWithHookDispatchers';
import { getHookDispatchManifestPathOfBrainDir } from '@src/domain.operations/brains/dispatch/getHookDispatchManifestPathOfBrainDir';
import { getOneHookDispatchManifest } from '@src/domain.operations/brains/dispatch/getOneHookDispatchManifest';
import { setHookDispatchManifest } from '@src/domain.operations/brains/dispatch/setHookDispatchManifest';
import { setHookDispatchManifestRepaired } from '@src/domain.operations/brains/dispatch/setHookDispatchManifestRepaired';
import type { getAllHooksOfLinkedRolesForClaudeCode } from '@src/domain.operations/init/hooks/getAllHooksOfLinkedRolesForClaudeCode';
import { isMechDeclaredInRepo } from '@src/domain.operations/mech/manifest/isMechDeclaredInRepo';

import { relative } from 'node:path';
import { asHookDispatchRulesForRoles } from './asHookDispatchRulesForRoles';
import { getAllHookDispatchRulesOfActor } from './getAllHookDispatchRulesOfActor';

/**
 * .what = write one actor's dispatch manifest from what each linked role declares, and return its
 *   settings with dispatchers that name that manifest
 * .why = with an `actors.yml` each actor has its own roles, the repo actor included, so none can narrow
 *   from another. each has a manifest of its own, as in the other layout (F235)
 *
 * .note = a fault of a role is in `faults`, never a throw: a brain boots, whichever role is broken
 * .note = the settings keep each hook that a person wrote by hand; every other is a rule
 * .note = an actor with no rule, and that never had one, gets no manifest and no dispatcher, but where the repo says
 *   aught of a mech: a stop there has strikes and faults to tell
 */
export const setActorHookDispatchManifestOfLinkedRoles = async (input: {
  by: 'init' | 'enroll';
  union: Awaited<ReturnType<typeof getAllHooksOfLinkedRolesForClaudeCode>>;
  settings: ClaudeCodeSettings;
  roles: string[];
  repoPath: string;
  repoActorBrainDir: string;
  actorBrainDir: string;
  isArmedByMods: boolean;
}): Promise<{
  settings: ClaudeCodeSettings;
  faults: { source: string; error: Error }[];
}> => {
  const { repoPath, union } = input;

  // what this actor has now, past any line that no one can read
  const manifestPath = getHookDispatchManifestPathOfBrainDir({
    brainDir: input.actorBrainDir,
  });
  const manifestPathRel = relative(repoPath, manifestPath);
  const { linesDropped } = await setHookDispatchManifestRepaired({
    manifestPath,
  });
  const manifestOwn = await getOneHookDispatchManifest({ path: manifestPath });

  // what it should have, narrowed to its own roles
  const pathOfRepoActor = getHookDispatchManifestPathOfBrainDir({
    brainDir: input.repoActorBrainDir,
  });
  const manifestOfRepoActor =
    pathOfRepoActor === manifestPath
      ? manifestOwn
      : await getOneHookDispatchManifest({ path: pathOfRepoActor });
  const { rules: rulesOfAll, faults } = getAllHookDispatchRulesOfActor({
    by: input.by,
    linked: union?.roles ?? null,
    rulesOwn: manifestOwn?.rules ?? [],
    rulesOfRepoActor: manifestOfRepoActor?.rules ?? [],
    repoPath,
  });
  const rules = asHookDispatchRulesForRoles({
    rules: rulesOfAll,
    roles: input.roles,
    isArmedByMods: input.isArmedByMods,
  });

  // the manifest lands before the settings that name it
  const isManifestOwed =
    !!manifestOwn ||
    rules.length > 0 ||
    isMechDeclaredInRepo({ gitroot: repoPath });
  if (isManifestOwed)
    await setHookDispatchManifest({ path: manifestPath, rules });
  return {
    settings: asSettingsWithHookDispatchers({
      settings: input.settings,
      rules: isManifestOwed ? rules : null,
      manifestPathRel,
    }),
    faults: [
      ...(linesDropped > 0
        ? [
            {
              source: manifestPathRel,
              error: new MalfunctionError(
                'a hook manifest had lines that no one could read, and they were dropped',
                {
                  lines: linesDropped,
                  hint: 'run `rhx init` to write each hook of its roles anew',
                },
              ),
            },
          ]
        : []),
      ...[...(union?.faults ?? []), ...faults].flatMap(({ author, error }) => [
        { source: author, error },
      ]),
    ],
  };
};
