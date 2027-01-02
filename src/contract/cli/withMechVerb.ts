import type { Command } from 'commander';

import { asTreeNodeLines, type TreeNode } from '@src/utils/asTreeNodeLines';

import { asCliOutputMode } from './asCliOutputMode';
import { type ContextMechVerb, genContextMechVerb } from './genContextMechVerb';
import { getCliInvocationArgs } from './getCliInvocationArgs';
import { renderCliOutput } from './renderCliOutput';
import { withCliOutputErrors } from './withCliOutputErrors';

/**
 * .what = one verb about skills and triggs: its context, its answer, and its errors, in the one shape
 * .why = each of them reads `--scope` and `--output` alike, and prints a tree or the same facts as json
 *
 * .note = a verb that prints as it goes answers null, and the frame prints no more
 */
export const withMechVerb = async (
  input: {
    command: Command;
    flags: { scope?: string; output?: string; forTree?: string };
  },
  run: (context: ContextMechVerb) => Promise<{
    /** its first line, whole: `⚡ roles mech cost` */
    head: string;
    nodes: TreeNode[];
    data: unknown;
  } | null>,
): Promise<void> =>
  withCliOutputErrors({
    args: getCliInvocationArgs({ command: input.command }),
    outputRaw: input.flags.output,
    run: async () => {
      const mode = asCliOutputMode({ raw: input.flags.output });
      const answer = await run(
        await genContextMechVerb({
          scopeRaw: input.flags.scope,
          treeRaw: input.flags.forTree,
          cwd: process.cwd(),
          env: process.env,
        }),
      );
      if (!answer) return;
      const tree = [
        answer.head,
        ...asTreeNodeLines({ nodes: answer.nodes, indent: '   ' }),
      ].join('\n');
      console.log(renderCliOutput({ mode, tree, data: answer.data }));
    },
  });
