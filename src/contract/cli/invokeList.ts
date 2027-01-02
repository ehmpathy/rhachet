import type { Command } from 'commander';
import { ConstraintError } from 'helpful-errors';

import type { RoleRegistry } from '@src/domain.objects/RoleRegistry';
import type { ContextConfigOfUsage } from '@src/domain.operations/config/ContextConfigOfUsage';
import { assureFindRole } from '@src/domain.operations/invoke/assureFindRole';
import { asTreeNodeLines, type TreeNode } from '@src/utils/asTreeNodeLines';

/**
 * .what = adds the "list" command to the CLI
 * .why = lets users list all available roles or skills across multiple registries
 *
 * .note = requires explicit config (rhachet.use.ts)
 */
export const invokeList = (
  { program }: { program: Command },
  context: ContextConfigOfUsage,
): void => {
  program
    .command('list')
    .description('list available roles or skills under a role')
    .option('--repo <slug>', 'list roles under this repo')
    .option('--role <slug>', 'list skills under this role (repo optional)')
    .action(async (opts: { repo?: string; role?: string }) => {
      // load registries just-in-time
      const registries = (await context.config.usage.get.registries.explicit())
        .registries;

      // list skills for a specific role
      if (opts.role) {
        const role = assureFindRole({ registries, slug: opts.role });
        const nodes = [
          ...Object.keys(role.skills.solid ?? {}),
          ...Object.keys(role.skills.rigid ?? {}),
        ];

        // most roles link a dir of skills, and those are found by a walk of .agent/ alone
        return printTree({
          head: role.slug,
          nodes:
            nodes.length > 0
              ? nodes
              : [
                  'no skill is declared by name · those in a dir that it links are in .agent/',
                ],
        });
      }

      // list roles for a specific repo
      if (opts.repo) {
        const registry = registries.find((r) => r.slug === opts.repo);
        if (!registry)
          ConstraintError.throw(`no repo named "${opts.repo}"`, {
            repo: opts.repo,
            repos: registries.flatMap(({ slug }) => [slug]),
            hint: '`rhx list` shows each repo, with its roles',
          });
        return printTree({
          head: registry.slug,
          nodes: asNodesOfRoles({ registry }),
        });
      }

      // list all repos and roles
      return printTree({
        head: 'repos',
        nodes: registries.flatMap((registry) => [
          { text: registry.slug, below: asNodesOfRoles({ registry }) },
        ]),
      });
    });
};

const asNodesOfRoles = (input: { registry: RoleRegistry }): TreeNode[] =>
  input.registry.roles.flatMap((role) => [`${role.slug} · ${role.purpose}`]);

/** each of the three lists is one tree, with a blank line on each side */
const printTree = (input: { head: string; nodes: TreeNode[] }): void =>
  console.log(
    [
      '',
      `📖 ${input.head}`,
      ...asTreeNodeLines({ nodes: input.nodes, indent: '   ' }),
      '',
    ].join('\n'),
  );
