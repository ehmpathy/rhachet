import type { ClaudeCodeSettings } from '@src/domain.operations/brains/claudeCodeSettings';

import { getOneRoleNotLinkedOfHook } from './getOneRoleNotLinkedOfHook';

/**
 * .what = the settings with each hook of a role no link names cut away, and the roles and count cut
 * .why = a tracked settings file from another tree names hooks of roles this tree never linked; the
 *   spawn check refuses a clone that would load them, and the enroll is the one place that can cure it
 *
 * .note = an entry left with no inner hook is cut whole; a settings with no cut comes back as is
 */
export const asHooksWithoutRolesNotLinked = (input: {
  settings: ClaudeCodeSettings;
  rolesLinked: string[];
}): { settings: ClaudeCodeSettings; roles: string[]; count: number } => {
  // settings with no hooks have none to cut
  const hooksSource = input.settings.hooks;
  if (!hooksSource) return { settings: input.settings, roles: [], count: 0 };

  // each inner hook, with the role it leaks for, or null where it stays
  const entriesByEvent = Object.entries(hooksSource).map(
    ([event, entries]) => ({
      event,
      entries: (entries ?? []).map((entry) => ({
        entry,
        // a hand-edited file may carry an entry with no hooks; the spawn check reads it the same way
        hooks: (entry.hooks ?? []).map((hook) => ({
          hook,
          role: getOneRoleNotLinkedOfHook({
            author: hook.author ?? null,
            command: hook.command,
            rolesLinked: input.rolesLinked,
          }),
        })),
      })),
    }),
  );
  const roles = entriesByEvent
    .flatMap((one) => one.entries.flatMap((e) => e.hooks.map((h) => h.role)))
    .filter((role): role is string => role !== null);
  // no hook leaks for a role, so the settings stay as they are
  if (roles.length === 0)
    return { settings: input.settings, roles: [], count: 0 };

  // keep the hooks that leak for no role; an entry or an event with none left goes with them
  const hooks = Object.fromEntries(
    entriesByEvent
      .map(
        (one) =>
          [
            one.event,
            one.entries
              .map((e) => ({
                ...e.entry,
                hooks: e.hooks
                  .filter((h) => h.role === null)
                  .map((h) => h.hook),
              }))
              .filter((entry) => entry.hooks.length > 0),
          ] as const,
      )
      .filter(([, entries]) => entries.length > 0),
  );
  return {
    settings: { ...input.settings, hooks },
    roles: [...new Set(roles)].sort(),
    count: roles.length,
  };
};
