import { ConstraintError } from 'helpful-errors';

import { ContextCli } from '@src/domain.objects/ContextCli';
import type { ClaudeCodeSettings } from '@src/domain.operations/brains/claudeCodeSettings';
import { asSettingsWithHookDispatchers } from '@src/domain.operations/brains/dispatch/asSettingsWithHookDispatchers';
import { getHookDispatchManifestPathOfBrainDir } from '@src/domain.operations/brains/dispatch/getHookDispatchManifestPathOfBrainDir';
import { getOneHookDispatchManifest } from '@src/domain.operations/brains/dispatch/getOneHookDispatchManifest';
import { isSettingsWithHookDispatchers } from '@src/domain.operations/brains/dispatch/isSettingsWithHookDispatchers';
import { setHookDispatchManifest } from '@src/domain.operations/brains/dispatch/setHookDispatchManifest';
import { asHookDispatchRulesForRoles } from '@src/domain.operations/enroll/asHookDispatchRulesForRoles';
import { getAllLinkedRoleRefs } from '@src/domain.operations/role/getAllLinkedRoleRefs';

import { relative } from 'node:path';
import { asHooksDroppedLine } from './asHooksDroppedLine';
import { getOneRoleNotLinkedOfHook } from './getOneRoleNotLinkedOfHook';

/**
 * .what = the repo actor's own manifest, less each rule of a role no link names, with one line on stderr
 * .why = the repo actor reads its manifest whole, so a rule of a role this tree never linked would stay
 *   in it and refuse every clone; the rule with no author, and the repo's stop sweep, stay
 *
 * .note = a manifest that is absent, or that has no such rule, is left as it is
 */
const setRepoActorManifestWithoutRolesNotLinked = async (input: {
  repoPath: string;
  repoActorBrainDir: string;
}): Promise<void> => {
  const manifestPath = getHookDispatchManifestPathOfBrainDir({
    brainDir: input.repoActorBrainDir,
  });
  const source = await getOneHookDispatchManifest({ path: manifestPath });
  if (!source) return;

  // the roles a link names, each as a pinned `repo/role`
  const rolesLinked = getAllLinkedRoleRefs(
    {},
    new ContextCli({ cwd: input.repoPath, gitroot: input.repoPath }),
  ).flatMap((ref) => [`${ref.repo}/${ref.role}`]);

  // each rule, with the role it leaks for, or null where it stays
  const rulesJudged = source.rules.flatMap((rule) => [
    {
      rule,
      role: getOneRoleNotLinkedOfHook({
        author: rule.author,
        command: rule.command,
        rolesLinked,
      }),
    },
  ]);
  const roles = rulesJudged
    .flatMap((one) => (one.role === null ? [] : [one.role]))
    .sort();
  if (roles.length === 0) return;

  // write the rest whole, then say which roles, how many, which file
  await setHookDispatchManifest({
    path: manifestPath,
    rules: rulesJudged
      .filter((one) => one.role === null)
      .flatMap((one) => [one.rule]),
  });
  const line = asHooksDroppedLine({
    kind: 'rules',
    roles: [...new Set(roles)],
    count: roles.length,
    fileRel: relative(input.repoPath, manifestPath),
  });
  if (line) console.error(line);
};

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
export const setActorHookDispatchManifestDerived = async (input: {
  settings: ClaudeCodeSettings;
  settingsSource: ClaudeCodeSettings;
  roles: string[];
  repoPath: string;
  repoActorBrainDir: string;
  actorBrainDir: string;
  isRepoActor: boolean;
  isArmedByMods: boolean;
}): Promise<ClaudeCodeSettings> => {
  if (input.isRepoActor) {
    await setRepoActorManifestWithoutRolesNotLinked({
      repoPath: input.repoPath,
      repoActorBrainDir: input.repoActorBrainDir,
    });
    return input.settings;
  }

  // read the source rules
  const sourcePath = getHookDispatchManifestPathOfBrainDir({
    brainDir: input.repoActorBrainDir,
  });
  const source = await getOneHookDispatchManifest({ path: sourcePath });

  // refuse a dispatcher whose rules are absent; a clone with no guards must never spawn silently
  if (
    !source &&
    isSettingsWithHookDispatchers({ settings: input.settingsSource })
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
  const rules = asHookDispatchRulesForRoles({
    rules: source.rules,
    roles: input.roles,
    isArmedByMods: input.isArmedByMods,
  });
  const manifestPath = getHookDispatchManifestPathOfBrainDir({
    brainDir: input.actorBrainDir,
  });
  await setHookDispatchManifest({ path: manifestPath, rules });
  return asSettingsWithHookDispatchers({
    settings: input.settings,
    rules,
    manifestPathRel: relative(input.repoPath, manifestPath),
  });
};
