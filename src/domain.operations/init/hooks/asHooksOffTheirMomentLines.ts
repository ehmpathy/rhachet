import type { HasRepo } from '@src/domain.objects/HasRepo';
import type { Role } from '@src/domain.objects/Role';
import { asBrainHooksOfRole } from '@src/domain.operations/brains/asBrainHooksOfRole';
import { getAllBootWordsOfHookFilter } from '@src/domain.operations/brains/dispatch/getAllBootWordsOfHookFilter';
import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

/**
 * .what = the hooks that don't run at the moment they ask for → their lines; none where each does
 * .why = no hook runs after its tool, or before a compaction, till the claude supplier can place one there. a
 *   guard that blocks a call it meant to look back on would read as a defect of its own
 */
export const asHooksOffTheirMomentLines = (input: {
  roles: HasRepo<Role>[];
}): string[] => {
  const hooks = input.roles.flatMap((role) =>
    asBrainHooksOfRole({ role }).flatMap((hook) => {
      const moment = asMomentInstead(hook);
      const text = `${role.repo}/${role.slug} · ${hook.command}`;
      return moment ? [{ text, below: [moment] }] : [];
    }),
  );
  if (hooks.length === 0) return [];
  return [
    '🪝 hooks that claude has no such moment for yet',
    ...asTreeNodeLines({ nodes: hooks, indent: '   ' }),
  ];
};

/** what it asks for, and when it runs in fact; null for a hook that runs at its own moment */
const asMomentInstead = (
  hook: ReturnType<typeof asBrainHooksOfRole>[number],
): string | null => {
  if (hook.event === 'onTool' && hook.filter?.when === 'after')
    return 'it asks for `when: after`, and runs before the tool; an exit 2 of it blocks the call';
  if (hook.event !== 'onBoot' || !hook.filter) return null;
  const words = getAllBootWordsOfHookFilter({ what: hook.filter.what });
  return words.length === 1 && words[0] === 'PreCompact'
    ? 'it asks for `PreCompact` alone, and never runs'
    : null;
};
