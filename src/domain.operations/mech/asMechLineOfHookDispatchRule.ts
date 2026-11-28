import type { HookDispatchRule } from '@src/domain.objects/HookDispatchRule';
import type { MechLine } from '@src/domain.objects/MechLine';

import type { MechFileOfRole } from './getAllMechFilesOfRepo';
import { asMechLinesOfRole } from './asMechLinesOfRole';
import { isMechLineOfHookCommand } from './isMechLineOfHookCommand';

/**
 * .what = the repo and role a rule's author names (`repo=<repo>/role=<role>`)
 */
const asRepoRoleOfAuthor = (input: {
  author: string;
}): { repoSlug: string; roleSlug: string } | null => {
  const found = /^repo=([^/]+)\/role=([^/]+)$/.exec(input.author);
  if (!found) return null;
  return { repoSlug: found[1]!, roleSlug: found[2]! };
};

/**
 * .what = the mech line of one manifest rule, with the mech.yml it was read from
 * .why = the compiled record joins each rule to its price, its fits and its deny
 *
 * .note = only a hook line binds a rule; a part (`in:`) and a drop bind none
 * .note = null where the rule's role prices no line for it: the rule runs at the stock price
 */
export const asMechLineOfHookDispatchRule = (input: {
  rule: HookDispatchRule;
  mechFiles: MechFileOfRole[];
}): { line: MechLine; path: string } | null => {
  const author = asRepoRoleOfAuthor({ author: input.rule.author });
  if (!author) return null;
  const commandOfRule = input.rule.path
    ? `bash ${input.rule.path}`
    : input.rule.command;
  const lines = asMechLinesOfRole({ mechFiles: input.mechFiles, ...author });
  return (
    lines.find(
      ({ line }) =>
        line.kind === 'hook' &&
        !line.parent &&
        !line.drop &&
        (isMechLineOfHookCommand({
          line,
          command: input.rule.command,
          roleSlug: author.roleSlug,
        }) ||
          isMechLineOfHookCommand({
            line,
            command: commandOfRule,
            roleSlug: author.roleSlug,
          })),
    ) ?? null
  );
};
