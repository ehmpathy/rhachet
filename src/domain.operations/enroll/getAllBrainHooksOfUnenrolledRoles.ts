import type { ClaudeCodeSettings } from '@src/domain.operations/brains/claudeCodeSettings';
import { isBrainHookOfRepoModSweep } from '@src/domain.operations/mods/isBrainHookOfRepoModSweep';

import { isBrainHookAuthorOfEnrolledRoles } from './isBrainHookAuthorOfEnrolledRoles';

/**
 * .what = every hook in a settings file that a role OUTSIDE the enrolled set authored
 * .why = a clone must load the hooks of its own roles and of no other. a hook whose author
 *   names a role the clone was not enrolled in is the config blend — e.g. a driver hook on a
 *   `--roles -driver` peer, which then drives the human's route
 *
 * .note = a hook with no author, or an author with no `role=` segment, is the human's own
 *   (their grove's) and names no role, so it is never reported
 * .note = a focus is stripped (`mechanic::flow` enrolls mechanic's hooks), and a pinned
 *   `repo/role` token enrolls that repo's role alone
 * .note = a mod-armed stop sweep is the repo's, never a foreign role's: the actor narrow keeps it
 *   on every actor (`isBrainHookOfRepoModSweep`), so it is never reported
 */
export const getAllBrainHooksOfUnenrolledRoles = (input: {
  settings: ClaudeCodeSettings;
  roles: string[];
  isArmedByMods: boolean;
}): { event: string; author: string }[] =>
  Object.entries(input.settings.hooks ?? {}).flatMap(([event, entries]) =>
    (entries ?? []).flatMap((entry) =>
      (entry.hooks ?? []).flatMap((hook) => {
        const author = hook.author;
        if (!author) return [];
        const isEnrolled = isBrainHookAuthorOfEnrolledRoles({
          author,
          roles: input.roles,
        });
        if (isEnrolled !== false) return [];
        if (
          isBrainHookOfRepoModSweep({
            author,
            command: hook.command,
            isArmedByMods: input.isArmedByMods,
          })
        )
          return [];
        return [{ event, author }];
      }),
    ),
  );
