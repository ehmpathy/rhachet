import { ConstraintError } from 'helpful-errors';

import type { ClaudeCodeSettings } from '@src/domain.operations/brains/claudeCodeSettings';
import { asSettingsWithBrainHookDispatchers } from '@src/domain.operations/brains/dispatch/asSettingsWithBrainHookDispatchers';
import { getBrainHookDispatchManifestPathOfBrainDir } from '@src/domain.operations/brains/dispatch/getBrainHookDispatchManifestPathOfBrainDir';
import { getOneBrainHookDispatchManifest } from '@src/domain.operations/brains/dispatch/getOneBrainHookDispatchManifest';
import { isSettingsWithBrainHookDispatchers } from '@src/domain.operations/brains/dispatch/isSettingsWithBrainHookDispatchers';
import { setBrainHookDispatchManifest } from '@src/domain.operations/brains/dispatch/setBrainHookDispatchManifest';
import { asBrainHookDispatchRulesForRoles } from '@src/domain.operations/enroll/asBrainHookDispatchRulesForRoles';

import { relative } from 'node:path';

/**
 * .what = write one actor's dispatch manifest — the repo actor's, narrowed to the actor's roles
 *   — and return its settings with dispatchers that name that manifest
 * .why = the per-role narrow cuts rules by author, and the rules live in the manifest, so the
 *   cut lands there. a `--roles -driver` clone's dispatcher runs no driver rule, because its
 *   manifest holds none
 *
 * .note = with no repo actor manifest and no dispatcher in the source settings (a repo not yet
 *   synced to the dispatcher), the settings pass through as the author narrow left them (F6)
 * .note = source settings that name a dispatcher with no manifest beside them refuse: the author
 *   narrow drops the dispatcher, so a pass-through would spawn the clone with no role hook at all
 * .note = the repo actor reads its own manifest; naught is narrowed or rewritten
 * .note = the manifest lands before the settings that name it, so a clone that spawns between
 *   the two writes never meets a dispatcher with no rules
 */
export const setActorBrainHookDispatchManifestDerived = async (input: {
  settings: ClaudeCodeSettings;
  settingsSource: ClaudeCodeSettings;
  roles: string[];
  repoPath: string;
  repoActorBrainDir: string;
  actorBrainDir: string;
  isRepoActor: boolean;
  isArmedByMods: boolean;
}): Promise<ClaudeCodeSettings> => {
  if (input.isRepoActor) return input.settings;

  // read the source rules
  const sourcePath = getBrainHookDispatchManifestPathOfBrainDir({
    brainDir: input.repoActorBrainDir,
  });
  const source = await getOneBrainHookDispatchManifest({ path: sourcePath });

  // refuse a dispatcher whose rules are absent; a clone with no guards must never spawn silently
  if (
    !source &&
    isSettingsWithBrainHookDispatchers({ settings: input.settingsSource })
  )
    throw new ConstraintError(
      'the repo actor settings name a hook dispatcher, but its manifest is absent',
      {
        manifest: relative(input.repoPath, sourcePath),
        hint: 'run `npx rhx init --hooks` to rewrite the manifest, then enroll again',
      },
    );

  // absent, with no dispatcher named → no dispatch to derive
  if (!source) return input.settings;

  // narrow the rules, write them, then name them from the settings
  const rules = asBrainHookDispatchRulesForRoles({
    rules: source.rules,
    roles: input.roles,
    isArmedByMods: input.isArmedByMods,
  });
  const manifestPath = getBrainHookDispatchManifestPathOfBrainDir({
    brainDir: input.actorBrainDir,
  });
  await setBrainHookDispatchManifest({ path: manifestPath, rules });
  return asSettingsWithBrainHookDispatchers({
    settings: input.settings,
    rules,
    manifestPathRel: relative(input.repoPath, manifestPath),
  });
};
