import type { RoleHooksOnBrain } from '@src/domain.objects/RoleHooksOnBrain';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import type { RoleTrigg } from '@src/domain.objects/RoleTrigg';
import { isRolesBootCommand } from '@src/domain.operations/boot/isRolesBootCommand';

import { BRAIN_HOOK_EVENTS } from './dispatch/constants';

/**
 * .what = a hook address the repo forbids, why, and each hook that is left out for it
 */
export interface HooksForbidden {
  source: string;
  reason: string;
  hooks: { role: RoleLinkRef; command: string }[];
}

/**
 * .what = the hook addresses a repo forbids, each with the hooks it leaves out, of both places a role may
 *   declare one in
 * .why = a ban takes a guard away though its role still declares it, so whoever syncs has to be told which
 *
 * .note = a ban that leaves none out is not in the list
 * .note = one declared in both places is one (F138); the boot hook of a role is none, since no sync
 *   installs it
 */
export const getAllHooksForbidden = (input: {
  bans: { source: string; reason: string; leftOut: RoleTrigg[] }[];
  roles: { ref: RoleLinkRef; onBrain: RoleHooksOnBrain | null }[];
}): HooksForbidden[] =>
  input.bans.flatMap(({ source, reason, leftOut }) => {
    const event = BRAIN_HOOK_EVENTS.find(
      (one) => source === `hook://brain.${one}`,
    );
    if (!event) return [];

    // from the two places
    const all = [
      ...leftOut.flatMap(({ repo, role, invoke }) => [
        { role: { repo, role }, command: invoke },
      ]),
      ...input.roles.flatMap(({ ref, onBrain }) => {
        const hooks = onBrain?.[event];
        if (!Array.isArray(hooks)) return [];
        return hooks.flatMap((hook) =>
          event === 'onBoot' && isRolesBootCommand(hook)
            ? []
            : [{ role: ref, command: hook.command }],
        );
      }),
    ];

    // each once
    const hooks = all.filter(
      (one, index) =>
        all.findIndex(
          ({ role, command }) =>
            role.repo === one.role.repo &&
            role.role === one.role.role &&
            command === one.command,
        ) === index,
    );
    return hooks.length > 0 ? [{ source, reason, hooks }] : [];
  });
