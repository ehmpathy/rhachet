import type { BrainCliEnrollmentManifest } from '@src/domain.objects/BrainCliEnrollmentManifest';
import { getActorOndiskDir } from '@src/domain.operations/actor/enrolled/getActorOndiskDir';
import { getBrainOndiskDir } from '@src/domain.operations/actor/enrolled/getBrainOndiskDir';
import { getOneRepoActorExid } from '@src/domain.operations/actor/enrolled/getOneRepoActorExid';
import { getOneRepoActorOndiskDir } from '@src/domain.operations/actor/enrolled/getOneRepoActorOndiskDir';
import { getActorsManifest } from '@src/domain.operations/actor/manifest/getActorsManifest';
import {
  CLAUDE_SETTINGS_FILENAMES,
  type ClaudeCodeSettings,
  readClaudeCodeSettings,
  writeClaudeCodeSettings,
} from '@src/domain.operations/brains/claudeCodeSettings';
import { getAllHooksOfLinkedRolesForClaudeCode } from '@src/domain.operations/init/hooks/getAllHooksOfLinkedRolesForClaudeCode';
import { isRepoSweepArmedByMods } from '@src/domain.operations/mods/isRepoSweepArmedByMods';
import { withRepoMutex } from '@src/infra/lock/withRepoMutex';

import { dirname, join } from 'node:path';
import { getSupportedBrainCommand } from '../brain/getSupportedBrainCommand';
import { asSettingsWithAttributionOff } from './asSettingsWithAttributionOff';
import { asSettingsWithoutCloneEnv } from './asSettingsWithoutCloneEnv';
import { getClaudeMdExcludesList } from './getClaudeMdExcludesList';
import { getSettingsForRoles } from './getSettingsForRoles';
import { setActorHookDispatchManifestDerived } from './setActorHookDispatchManifestDerived';
import { setActorHookDispatchManifestOfLinkedRoles } from './setActorHookDispatchManifestOfLinkedRoles';

/**
 * .what = the hooks that each linked role declares, for a repo with an `actors.yml`
 */
type HooksUnion = Awaited<
  ReturnType<typeof getAllHooksOfLinkedRolesForClaudeCode>
>;

/**
 * .what = writes an actor's `settings.of.repo.json`: the repo actor's settings, narrowed to
 *         the actor's own roles, plus the claudeMdExcludes a clone carries
 * .why = the one settings file a clone reads at the `--settings` rank
 *        (define.brain-dir-layout-is-one-for-every-actor). the same function serves enroll
 *        and init, so an actor's settings derive one way, from one source
 *
 * .note = the source is the repo actor's `settings.of.repo.json` — a role init that writes it by
 *   name adds its own keys there, and with no manifest the hook sync writes every linked role's
 *   hooks there too
 * .note = `faults` names each role whose hooks could not be read, or not be made into a rule. none of
 *   them stops the write: what that role had stays, and the brain boots (F235). `by` says who asks,
 *   since only an init takes an absent `mech.yml` of our own role as gone (F261)
 * .note = drops every clone identity key from the `env` keys — a spawn mints a depth, a config
 *   never does
 * .note = sets `attribution` to `{ commit: '', pr: '' }`, so claude injects no co-author
 *   trailer or pr footer into any clone of the actor (asSettingsWithAttributionOff)
 * .note = with no manifest the repo actor is the source itself: its hooks are never narrowed (a
 *   narrow would drop any hook with no author), only its claudeMdExcludes are set. under a
 *   manifest every actor narrows from the linked roles' hooks
 *   (`setActorHookDispatchManifestOfLinkedRoles`)
 * .note = the excludes name the actor's own doors too: a clone's boot rides
 *   `--system-prompt-file` and its drift rides `--add-dir`, never a brain dir door
 *   (`getClaudeMdExcludesList`)
 * .note = the read of the source and the write of the target take both files' mutexes, the
 *   source's first. a hook sync (the shield) or a layout findsert on the same file waits its
 *   turn, so a whole-file write here never drops a hook another `rhx` wrote between the read
 *   and the write. the write itself stays atomic (temp + rename) for a reader with no lock
 * .note = for the repo actor the source and the target are one file, so it takes one mutex,
 *   never the same one twice — the mutex is not reentrant
 */
export const genBrainCliConfigArtifact = async (input: {
  by: 'init' | 'enroll';
  enrollment: BrainCliEnrollmentManifest;
  exid: string;
  repoPath: string;
}): Promise<{
  configPath: string;
  faults: { source: string; error: Error }[];
}> => {
  const { enrollment, repoPath } = input;

  // validate brain is supported (shared transformer — throws ConstraintError if not)
  getSupportedBrainCommand({ brain: enrollment.brain });

  // the source (the repo actor) and the target (this actor)
  const repoActorBrainDir = getBrainOndiskDir({
    actorDir: getOneRepoActorOndiskDir({ repoPath }),
  });
  const actorBrainDir = getBrainOndiskDir({
    actorDir: getActorOndiskDir({ repoPath, exid: input.exid }),
  });
  const isRepoActor = input.exid === getOneRepoActorExid({ repoPath });

  // a mod-armed stop sweep rides every actor, so each narrow below keeps it
  const isArmedByMods = isRepoSweepArmedByMods({ gitroot: repoPath });

  // under a manifest, the hooks come from the linked roles, never the repo actor's file: the
  //   repo actor there is narrowed to its own roles, so its file cannot serve a peer
  //   (inventory.of=requirements.case=9). with no manifest the repo actor's file has the
  //   whole union, as on main
  const declared = getActorsManifest({ repoPath })
    ? {
        union: await getAllHooksOfLinkedRolesForClaudeCode({
          repoPath,
          roles: enrollment.roles,
        }),
      }
    : null;

  // read the source and write the target as one critical section: the source mutex first,
  //   then the target's. every writer of `settings.of.repo.json` takes them in this order, the
  //   source before any actor's, so two never wait on each other
  const withinLocks = () =>
    setActorSettingsRepoWithinLock({
      by: input.by,
      enrollment,
      repoPath,
      repoActorBrainDir,
      actorBrainDir,
      isRepoActor,
      isArmedByMods,
      declared,
    });
  const withSourceLocked = () =>
    isRepoActor
      ? withinLocks()
      : withRepoMutex(
          {
            repoPath,
            path: join(actorBrainDir, CLAUDE_SETTINGS_FILENAMES.repo),
          },
          withinLocks,
        );
  return withRepoMutex(
    {
      repoPath,
      path: join(repoActorBrainDir, CLAUDE_SETTINGS_FILENAMES.repo),
    },
    withSourceLocked,
  );
};

/**
 * .what = the read of the source settings, the narrow, and the write of the actor's file;
 *         the caller has both mutexes (one, for the repo actor)
 */
const setActorSettingsRepoWithinLock = async (input: {
  by: 'init' | 'enroll';
  enrollment: BrainCliEnrollmentManifest;
  repoPath: string;
  repoActorBrainDir: string;
  actorBrainDir: string;
  isRepoActor: boolean;
  isArmedByMods: boolean;
  declared: { union: HooksUnion } | null;
}): Promise<{
  configPath: string;
  faults: { source: string; error: Error }[];
}> => {
  const { repoActorBrainDir, actorBrainDir } = input;

  // read the repo actor's settings; narrow the hooks to this actor's roles
  const settingsSource = await readClaudeCodeSettings({
    from: dirname(repoActorBrainDir),
  });
  const { settings: settingsNarrowed, faults } =
    await getSettingsNarrowedForActor({ ...input, settingsSource });

  // drop any clone identity key from the env keys, so the spawn alone sets the depth
  const settingsWithoutCloneEnv = asSettingsWithoutCloneEnv({
    settings: settingsNarrowed,
  });

  // empty claude's commit + pr attribution, so no clone is told to add a trailer or footer
  const settings = asSettingsWithAttributionOff({
    settings: settingsWithoutCloneEnv,
  });

  // exclude every brain dir door, the actor's own too: a clone boots from its system prompt
  //   and reads its drift from its clone boot dir, so a door would load the boot twice
  //   or load another actor's corpus beside it (D5, D12)
  const claudeMdExcludes = getClaudeMdExcludesList();

  // write the actor's settings.of.repo.json
  await writeClaudeCodeSettings({
    settings: { ...settings, claudeMdExcludes },
    to: dirname(actorBrainDir),
  });

  return {
    configPath: join(actorBrainDir, CLAUDE_SETTINGS_FILENAMES.repo),
    faults,
  };
};

/**
 * .what = the settings an actor's clone reads: the repo actor's non-hook keys, and the hooks of
 *         this actor's own roles, by dispatchers that name the manifest it writes for them
 * .why = one place decides the hook source and the narrow, for both layouts
 *
 * .note = no `actors.yml` → the repo actor's file is the union; the repo actor keeps it whole (a
 *   narrow would drop any hook with no author), every other actor narrows from it — main's path
 * .note = an `actors.yml` → the linked roles' hooks are the union, and EVERY actor narrows from it,
 *   the repo actor too. the repo actor keeps its own authorless hooks — a hand edit is never lost
 */
const getSettingsNarrowedForActor = async (
  input: Parameters<typeof setActorSettingsRepoWithinLock>[0] & {
    settingsSource: ClaudeCodeSettings;
  },
): Promise<{
  settings: ClaudeCodeSettings;
  faults: { source: string; error: Error }[];
}> => {
  const { settingsSource, isRepoActor, isArmedByMods } = input;
  const { roles } = input.enrollment;

  // with an `actors.yml`, by what each linked role declares
  if (input.declared)
    return setActorHookDispatchManifestOfLinkedRoles({
      by: input.by,
      union: input.declared.union,
      settings: isRepoActor ? settingsSource : { ...settingsSource, hooks: {} },
      roles,
      repoPath: input.repoPath,
      repoActorBrainDir: input.repoActorBrainDir,
      actorBrainDir: input.actorBrainDir,
      isArmedByMods,
    });

  // with none, by what the repo actor has; its manifest is written before the settings that name it
  const settings = await setActorHookDispatchManifestDerived({
    settings: isRepoActor
      ? settingsSource
      : getSettingsForRoles({ settings: settingsSource, roles, isArmedByMods }),
    settingsSource,
    roles,
    repoPath: input.repoPath,
    repoActorBrainDir: input.repoActorBrainDir,
    actorBrainDir: input.actorBrainDir,
    isRepoActor,
    isArmedByMods,
  });
  return { settings, faults: [] };
};
