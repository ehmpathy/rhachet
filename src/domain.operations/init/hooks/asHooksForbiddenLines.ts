import type { HooksForbidden } from '@src/domain.operations/brains/getAllHooksForbidden';
import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

/**
 * .what = the hooks a repo's bans leave out → their lines; none where no ban leaves one out
 * .why = whoever wrote the ban sees what it did, and a guard that is gone is gone by name (F297)
 *
 * .note = a hook on tool calls is a guard, so each one is named; of the rest, how many is enough
 */
export const asHooksForbiddenLines = (input: {
  bans: HooksForbidden[];
}): string[] => {
  if (input.bans.length === 0) return [];
  return [
    '🪝 hooks forbidden by .agent/budget.mech.yml',
    ...asTreeNodeLines({
      nodes: input.bans.flatMap(({ source, reason, hooks }) => [
        {
          text: `${source} · ${hooks.length} ${hooks.length === 1 ? 'hook' : 'hooks'} left out, since ${reason}`,
          below:
            source === 'hook://brain.onTool'
              ? hooks.flatMap(({ role, command }) => [
                  `${role.repo}/${role.role} · ${command}`,
                ])
              : [],
        },
      ]),
      indent: '   ',
    }),
  ];
};
