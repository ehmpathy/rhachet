import type { BrainHookEvent } from '@src/domain.objects/BrainHookEvent';
import type { MechLine } from '@src/domain.objects/MechLine';
import type { Role } from '@src/domain.objects/Role';
import type { RoleHookOnBrain } from '@src/domain.objects/RoleHookOnBrain';
import type { RoleHooksOnBrain } from '@src/domain.objects/RoleHooksOnBrain';
import { BRAIN_HOOK_EVENTS } from '@src/domain.operations/brains/dispatch/constants';

import { asRunPathOfCommand } from './asRunPathOfCommand';
import { isMechLineInPlaceOfHookCommand } from './isMechLineInPlaceOfHookCommand';
import { isMechLineOfHookCommand } from './isMechLineOfHookCommand';

const TIMEOUT_SECONDS_DEFAULT = 10;

/**
 * .what = is this line an own hook: a hook line that runs a file on a moment?
 *
 * .note = a part (`in:`), a drop, and a retired line name no hook of their own
 */
const isOwnHookLine = (line: MechLine): boolean =>
  line.kind === 'hook' &&
  !!line.on &&
  !!line.run &&
  !line.parent &&
  !line.drop &&
  line.status !== 'retire';

/**
 * .what = the role hook an own-hook line declares
 */
const asRoleHookOfMechLine = (line: MechLine): RoleHookOnBrain => {
  const isFiltered = line.on!.matcher !== '*' || line.on!.when === 'after';
  return {
    command: line.run!,
    timeout: { seconds: line.timeoutSeconds ?? TIMEOUT_SECONDS_DEFAULT },
    ...(isFiltered
      ? {
          filter: {
            what: line.on!.matcher,
            ...(line.on!.when === 'after' ? { when: 'after' as const } : {}),
          },
        }
      : {}),
  };
};

/**
 * .what = a role whose hooks its mech lines have shaped
 * .why = a role prices its hooks in mech.yml, and the same file may drop a stock hook or add a
 *   hook of its own (a mod's fast hook); the sync then places the shaped set, unchanged
 *
 * .note = a `drop: true` line takes out each stock hook it binds, on any event
 * .note = an own-hook line adds its hook to its event, unless a declared hook already runs its
 *   file; it takes out each stock hook of that event it stands in place of
 * .note = a hook no line binds stays as declared: it runs at the stock price
 */
export const asRoleWithMechLines = (input: {
  role: Role;
  lines: MechLine[];
}): Role => {
  if (!input.lines.length) return input.role;
  const onBrain: RoleHooksOnBrain = input.role.hooks?.onBrain ?? {};
  const linesDrop = input.lines.filter(
    (line) => line.kind === 'hook' && line.drop,
  );
  const linesOwn = input.lines.filter(isOwnHookLine);

  const onBrainShaped = BRAIN_HOOK_EVENTS.reduce<RoleHooksOnBrain>(
    (shaped, event: BrainHookEvent) => {
      const declared = onBrain[event] ?? [];
      const linesOwnOfEvent = linesOwn.filter(
        (line) => line.on!.event === event,
      );

      // the stock hooks a drop line or an own line takes out
      const kept = declared.filter(
        (hook) =>
          !linesDrop.some((line) =>
            isMechLineOfHookCommand({
              line,
              command: hook.command,
              roleSlug: input.role.slug,
            }),
          ) &&
          !linesOwnOfEvent.some((line) =>
            isMechLineInPlaceOfHookCommand({ line, command: hook.command }),
          ),
      );

      // the own hooks no declared hook already runs
      const pathsKept = new Set(
        kept.map((hook) => asRunPathOfCommand({ command: hook.command })),
      );
      const added = linesOwnOfEvent
        .filter(
          (line) => !pathsKept.has(asRunPathOfCommand({ command: line.run })),
        )
        .map(asRoleHookOfMechLine);

      const all = [...kept, ...added];
      if (!all.length && !onBrain[event]) return shaped;
      return { ...shaped, [event]: all };
    },
    {},
  );

  return {
    ...input.role,
    hooks: { ...input.role.hooks, onBrain: onBrainShaped },
  };
};
