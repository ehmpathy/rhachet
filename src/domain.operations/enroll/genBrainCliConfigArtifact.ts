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
import { asFileRelOfBrainDirFile } from './asFileRelOfBrainDirFile';
import { asHooksDroppedLine } from './asHooksDroppedLine';
import { asHooksWithoutRolesNotLinked } from './asHooksWithoutRolesNotLinked';
import { asSettingsWithAttributionOff } from './asSettingsWithAttributionOff';
import { asSettingsWithoutCloneEnv } from './asSettingsWithoutCloneEnv';
import { getAllRoleTokensLinked } from './getAllRoleTokensLinked';
import { getClaudeMdExcludesList } from './getClaudeMdExcludesList';
import { getSettingsForRoles } from './getSettingsForRoles';
import { setActorHookDispatchManifestDerived } from './setActorHookDispatchManifestDerived';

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
 * .note = drops every clone identity key from the `env` map — a spawn mints a depth, a config
 *   never does
 * .note = sets `attribution` to `{ commit: '', pr: '' }`, so claude injects no co-author
 *   trailer or pr footer into any clone of the actor (asSettingsWithAttributionOff)
 * .note = with no manifest the repo actor is the source itself: its hooks are never narrowed to a
 *   roleset (a narrow would drop any hook with no author); only the hooks of a role no link
 *   names are dropped (`setRepoActorSettingsWithoutRolesNotLinked`), and its claudeMdExcludes are
 *   set. under a manifest every actor narrows from the linked roles' hooks
 *   (`asSettingsNarrowedForActor`)
 * .note = the excludes name the actor's own doors too: a clone's boot rides
 *   `--system-prompt-file` and its drift rides `--add-dir`, never a brain dir door
 *   (`getClaudeMdExcludesList`)
 * .note = the read of the source and the write of the target hold both files' mutexes, the
 *   source's first. a hook sync (the shield) or a layout findsert on the same file waits its
 *   turn, so a whole-file write here never drops a hook another `rhx` wrote between the read
 *   and the write. the write itself stays atomic (temp + rename) for a reader with no lock
 * .note = for the repo actor the source and the target are one file, so it holds one mutex,
 *   never the same one twice — the mutex is not reentrant
 */
export const genBrainCliConfigArtifact = async (input: {
  enrollment: BrainCliEnrollmentManifest;
  exid: string;
  repoPath: string;
}): Promise<{ configPath: string }> => {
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
  //   (inventory.of=requirements.case=9). with no manifest the repo actor's file holds the
  //   whole union, as on main
  const hooksOfLinkedRoles = getActorsManifest({ repoPath })
    ? await getAllHooksOfLinkedRolesForClaudeCode({
        repoPath,
        roles: enrollment.roles,
      })
    : null;

  // read the source and write the target as one critical section: the source mutex first,
  //   then the target's. every writer of `settings.of.repo.json` takes them in this order, the
  //   source before any actor's, so two never wait on each other
  const withinLocks = () =>
    setActorSettingsRepoWithinLock({
      enrollment,
      repoPath,
      repoActorBrainDir,
      actorBrainDir,
      isRepoActor,
      isArmedByMods,
      hooksOfLinkedRoles,
    });
  const withSourceHeld = () =>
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
    withSourceHeld,
  );
};

/**
 * .what = the read of the source settings, the narrow, and the write of the actor's file;
 *         the caller holds both mutexes (one, for the repo actor)
 */
const setActorSettingsRepoWithinLock = async (input: {
  enrollment: BrainCliEnrollmentManifest;
  repoPath: string;
  repoActorBrainDir: string;
  actorBrainDir: string;
  isRepoActor: boolean;
  isArmedByMods: boolean;
  hooksOfLinkedRoles: NonNullable<ClaudeCodeSettings['hooks']> | null;
}): Promise<{ configPath: string }> => {
  const {
    enrollment,
    repoPath,
    repoActorBrainDir,
    actorBrainDir,
    isRepoActor,
    isArmedByMods,
    hooksOfLinkedRoles,
  } = input;

  // read the repo actor's settings; narrow the hooks to this actor's roles
  const settingsSource = await readClaudeCodeSettings({
    from: dirname(repoActorBrainDir),
  });
  const settingsNarrowedByRoles = asSettingsNarrowedForActor({
    settingsSource,
    hooksOfLinkedRoles,
    roles: enrollment.roles,
    isRepoActor,
    isArmedByMods,
  });

  // the repo actor's file passes through whole, so a hook of a role no link names would stay in it
  //   and refuse every clone: drop it here, and say so. a hook with no author stays
  const dropOfSettings =
    isRepoActor && hooksOfLinkedRoles === null
      ? getRepoActorSettingsWithoutRolesNotLinked({
          settings: settingsNarrowedByRoles,
          repoPath,
          fileRel: asFileRelOfBrainDirFile({
            repoPath,
            brainDir: repoActorBrainDir,
            filename: CLAUDE_SETTINGS_FILENAMES.repo,
          }),
        })
      : { settings: settingsNarrowedByRoles, line: null };
  const settingsNarrowedByAuthor = dropOfSettings.settings;

  // narrow the repo actor's dispatch manifest to this actor's roles, written before the
  //   settings that name it; the actor's dispatchers then name its own manifest
  //   .note = under `.agent/actors.yml` the hooks come per rule from the linked roles, as on
  //     main: the root sync writes no repo actor manifest there, so a manifest on disk is stale
  const settingsNarrowed =
    hooksOfLinkedRoles === null
      ? await setActorHookDispatchManifestDerived({
          settings: settingsNarrowedByAuthor,
          settingsSource,
          roles: enrollment.roles,
          repoPath,
          repoActorBrainDir,
          actorBrainDir,
          isRepoActor,
          isArmedByMods,
        })
      : settingsNarrowedByAuthor;

  // drop any clone identity key from the env map, so the spawn alone sets the depth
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

  // say the drop of the settings once it has landed in the file
  if (dropOfSettings.line) console.error(dropOfSettings.line);

  return {
    configPath: join(actorBrainDir, CLAUDE_SETTINGS_FILENAMES.repo),
  };
};

/**
 * .what = the repo actor's settings, less each hook of a role no link names, and the receipt line
 * .why = a tracked file may name hooks this tree never linked; the writer that enroll and init both
 *   call rewrites the file whole, so the drop lands in it. the line is said after that write, so a
 *   failure between the cut and the write never leaves a receipt for a drop that did not land
 */
const getRepoActorSettingsWithoutRolesNotLinked = (input: {
  settings: ClaudeCodeSettings;
  repoPath: string;
  fileRel: string;
}): { settings: ClaudeCodeSettings; line: string | null } => {
  const rolesLinked = getAllRoleTokensLinked({ repoPath: input.repoPath });
  const dropped = asHooksWithoutRolesNotLinked({
    settings: input.settings,
    rolesLinked,
  });
  const line = asHooksDroppedLine({
    kind: 'hooks',
    roles: dropped.roles,
    count: dropped.count,
    fileRel: input.fileRel,
  });
  return { settings: dropped.settings, line };
};

/**
 * .what = the settings an actor's clone reads: the repo actor's non-hook keys, and the hooks of
 *         this actor's own roles
 * .why = one place decides the hook source and the narrow, for both layouts
 *
 * .note = no manifest → the repo actor's file is the union; the repo actor keeps it, less the hooks
 *   of a role no link names (a narrow would drop any hook with no author), every other actor
 *   narrows from it — main's path
 * .note = a manifest → the linked roles' hooks are the union, and EVERY actor narrows from it,
 *   the repo actor too. the repo actor keeps its own authorless hooks — a hand edit is never lost
 */
const asSettingsNarrowedForActor = (input: {
  settingsSource: ClaudeCodeSettings;
  hooksOfLinkedRoles: NonNullable<ClaudeCodeSettings['hooks']> | null;
  roles: string[];
  isRepoActor: boolean;
  isArmedByMods: boolean;
}): ClaudeCodeSettings => {
  // no manifest: main's path, plus the mod-armed sweep for every actor
  if (input.hooksOfLinkedRoles === null)
    return input.isRepoActor
      ? input.settingsSource
      : getSettingsForRoles({
          settings: input.settingsSource,
          roles: input.roles,
          isArmedByMods: input.isArmedByMods,
        });

  // a manifest: narrow the linked roles' union to this actor's roles
  const narrowed = getSettingsForRoles({
    settings: { ...input.settingsSource, hooks: input.hooksOfLinkedRoles },
    roles: input.roles,
    isArmedByMods: input.isArmedByMods,
  });
  if (!input.isRepoActor) return narrowed;

  // the repo actor keeps the hooks a human added by hand to its own file
  return {
    ...narrowed,
    hooks: asHooksMerged({
      base: narrowed.hooks ?? {},
      extra: asHooksAuthorless({ hooks: input.settingsSource.hooks ?? {} }),
    }),
  };
};

/**
 * .what = only the hook entries whose inner hooks carry no author
 */
const asHooksAuthorless = (input: {
  hooks: NonNullable<ClaudeCodeSettings['hooks']>;
}): NonNullable<ClaudeCodeSettings['hooks']> =>
  Object.fromEntries(
    Object.entries(input.hooks)
      .map(
        ([event, entries]) =>
          [
            event,
            (entries ?? [])
              .map((entry) => ({
                ...entry,
                hooks: (entry.hooks ?? []).filter((hook) => !hook.author),
              }))
              .filter((entry) => entry.hooks.length > 0),
          ] as const,
      )
      .filter(([, entries]) => entries.length > 0),
  );

/**
 * .what = two hook maps joined, event by event, base entries first
 */
const asHooksMerged = (input: {
  base: NonNullable<ClaudeCodeSettings['hooks']>;
  extra: NonNullable<ClaudeCodeSettings['hooks']>;
}): NonNullable<ClaudeCodeSettings['hooks']> => {
  const events = [
    ...new Set([...Object.keys(input.base), ...Object.keys(input.extra)]),
  ] as Array<keyof NonNullable<ClaudeCodeSettings['hooks']>>;
  return Object.fromEntries(
    events.map((event) => [
      event,
      [...(input.base[event] ?? []), ...(input.extra[event] ?? [])],
    ]),
  );
};
