import { MalfunctionError } from 'helpful-errors';

import type { ActorOndisk } from '@src/domain.objects/ActorOndisk';
import { BrainCliEnrollmentManifest } from '@src/domain.objects/BrainCliEnrollmentManifest';
import { getActorOndiskDir } from '@src/domain.operations/actor/enrolled/getActorOndiskDir';
import { getBrainOndiskDir } from '@src/domain.operations/actor/enrolled/getBrainOndiskDir';
import { setBrainDirSettingsLayout } from '@src/domain.operations/actor/enrolled/setBrainDirSettingsLayout';
import { readClaudeCodeSettings } from '@src/domain.operations/brains/claudeCodeSettings';
import { asHookUniqueKey } from '@src/domain.operations/brains/dispatch/asHookUniqueKey';
import { HOOK_DISPATCH } from '@src/domain.operations/brains/dispatch/constants';
import { getHookDispatchManifestPathOfBrainDir } from '@src/domain.operations/brains/dispatch/getHookDispatchManifestPathOfBrainDir';
import { getOneHookDispatchManifest } from '@src/domain.operations/brains/dispatch/getOneHookDispatchManifest';
import { getHomeDir } from '@src/infra/getHomeDir';

import { dirname, join } from 'node:path';
import { genBrainCliConfigArtifact } from './genBrainCliConfigArtifact';

/**
 * .what = derive one enrolled actor's `settings.of.repo.json` from the repo actor's, and report
 *         its hooks before and after
 * .why = the same derivation enroll runs at spawn, so an actor's settings never drift from the
 *        repo actor's (usecase.9). it lives with enroll, whose derivation it re-runs, so a sweep
 *        over actors (init's hook sync) calls ONE operation here rather than compose the layout,
 *        the brain dir paths and the derivation itself. enroll reads actor, never the reverse
 *
 * .note = the hooks come back as two maps, keyed by identity (`asHookUniqueKey`) and valued by the
 *   whole hook body (matcher included); the caller tallies them in its own report vocabulary
 * .note = the `claudeMdExcludes` come back before and after too, so a report can name each
 *   entry the derivation dropped — a per-machine home path above all
 */
export const setActorSettingsDerived = async (input: {
  actor: ActorOndisk;
  repoPath: string;
}): Promise<{
  hooks: { before: Map<string, string>; after: Map<string, string> };
  excludes: { before: string[]; after: string[] };
}> => {
  const brainDir = getBrainOndiskDir({
    actorDir: getActorOndiskDir({
      repoPath: input.repoPath,
      exid: input.actor.exid,
    }),
  });
  const before = await getAllHooksByKeyOfBrainDir({ brainDir });
  const excludesBefore = await getAllClaudeMdExcludesOfBrainDir({ brainDir });
  await setBrainDirSettingsLayout({
    repoPath: input.repoPath,
    brainDir,
    home: getHomeDir(),
  });
  await genBrainCliConfigArtifact({
    enrollment: new BrainCliEnrollmentManifest({
      brain: input.actor.brain,
      roles: input.actor.roles,
    }),
    exid: input.actor.exid,
    repoPath: input.repoPath,
  });
  const after = await getAllHooksByKeyOfBrainDir({ brainDir });
  const excludesAfter = await getAllClaudeMdExcludesOfBrainDir({ brainDir });
  return {
    hooks: { before, after },
    excludes: { before: excludesBefore, after: excludesAfter },
  };
};

/**
 * .what = the `claudeMdExcludes` of a brain dir's settings.of.repo.json, or [] where absent
 */
const getAllClaudeMdExcludesOfBrainDir = async (input: {
  brainDir: string;
}): Promise<string[]> => {
  const settings = await readClaudeCodeSettings({
    from: dirname(input.brainDir),
  });
  const excludes: unknown = settings.claudeMdExcludes;
  if (!Array.isArray(excludes)) return [];
  return excludes.filter(
    (pattern): pattern is string => typeof pattern === 'string',
  );
};

/**
 * .what = every hook that runs for a brain dir, keyed by identity (`asHookUniqueKey`), valued by its
 *         body (matcher and timeout): each settings hook but the dispatcher, plus each rule of
 *         the dispatch manifest beside it
 * .why = a before/after pair of these tallies what one derivation added, changed, and
 *        removed — a changed timeout or matcher keeps the key and moves the body. a role hook
 *        that moved from the settings into the manifest keeps its key and its body, so the
 *        move itself reads as no change
 * .note = a settings hook's timeout is in claude's unit, seconds, as the published claude
 *   adapter writes it; the manifest holds seconds too, so both read as written
 */
const getAllHooksByKeyOfBrainDir = async (input: {
  brainDir: string;
}): Promise<Map<string, string>> => {
  const settings = await readClaudeCodeSettings({
    from: dirname(input.brainDir),
  });
  const manifest = await getOneHookDispatchManifest({
    path: getHookDispatchManifestPathOfBrainDir({ brainDir: input.brainDir }),
  });
  const asBody = (body: { matcher: string | undefined; timeout: unknown }) =>
    JSON.stringify({ matcher: body.matcher || '*', timeout: body.timeout });
  return new Map([
    ...Object.entries(settings.hooks ?? {}).flatMap(([event, entries]) =>
      // an entry in the flat shape (`{ matcher, command }`, no `hooks` array) is not claude's:
      //   another brain's adapter or a human wrote it. the claude derivation never writes that
      //   shape, so it is absent from both tallies alike and moves no count
      (entries ?? []).flatMap((entry) =>
        getAllHooksOfEntry({ entry, event, brainDir: input.brainDir })
          .filter((hook) => hook.author !== HOOK_DISPATCH.author)
          .map(
            (hook) =>
              [
                asHookUniqueKey({
                  hook: {
                    author: hook.author ?? '',
                    event,
                    command: hook.command,
                  },
                }),
                asBody({ matcher: entry.matcher, timeout: hook.timeout }),
              ] as const,
          ),
      ),
    ),
    ...(manifest?.rules ?? []).map(
      (rule) =>
        [
          asHookUniqueKey({ hook: rule }),
          asBody({ matcher: rule.matcher, timeout: rule.timeoutSeconds }),
        ] as const,
    ),
  ]);
};

/**
 * .what = the hooks one settings entry holds
 * .why = an entry with no `hooks` key is the flat shape another writer owns, and holds none
 *   of claude's; an entry whose `hooks` is present but is not a list is a corrupt settings
 *   file, and fails loud rather than read as empty
 */
const getAllHooksOfEntry = <THook>(input: {
  entry: { hooks?: THook[] };
  event: string;
  brainDir: string;
}): THook[] => {
  const { hooks } = input.entry;
  if (hooks === undefined) return [];
  if (Array.isArray(hooks)) return hooks;
  return MalfunctionError.throw(
    'settings.of.repo.json is corrupt — a hook entry holds `hooks` that is not a list',
    {
      brainDir: input.brainDir,
      event: input.event,
      found: hooks,
      // the hint names the file itself: an enrolled actor's brain dir is gitignored, so no
      //   git restore reaches it; a hand fix of the one entry is the cure for every actor
      hint: `in ${join(input.brainDir, 'settings.of.repo.json')}, make each \`hooks\` under \`${input.event}\` a list of hook commands, then retry`,
    },
  );
};
