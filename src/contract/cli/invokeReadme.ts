import type { Command } from 'commander';
import { ConstraintError } from 'helpful-errors';

import type { ContextConfigOfUsage } from '@src/domain.operations/config/ContextConfigOfUsage';
import { assureFindRole } from '@src/domain.operations/invoke/assureFindRole';
import { indentLines } from '@src/infra/indentLines';

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * .what = main entrypoint for `readme` CLI command
 * .why = allows devs to introspect registry or role documentation from the CLI
 *
 * .note = requires explicit config (rhachet.use.ts)
 */
export const invokeReadme = (
  { program }: { program: Command },
  context: ContextConfigOfUsage,
): void => {
  program
    .command('readme')
    .description('print documentation for the registry or a role')
    .option('--repo <slug>', 'which repo to inspect')
    .option('--role <slug>', 'which role to inspect')
    .action(async (opts: { repo?: string; role?: string }) => {
      // load registries just-in-time
      const registries = (await context.config.usage.get.registries.explicit())
        .registries;

      // no inputs provided
      if (!opts.repo && !opts.role)
        ConstraintError.throw('must provide --repo or --role');

      // resolve registry by repo slug
      const registry = opts.repo
        ? registries.find((r) => r.slug === opts.repo)
        : null;
      if (!opts.role) {
        if (!registry)
          ConstraintError.throw(`no repo named "${opts.repo}"`, {
            repo: opts.repo,
            repos: registries.flatMap(({ slug }) => [slug]),
            hint: '`rhx list` shows each repo, with its roles',
          });

        // repo level readme
        const repoReadmeContent = readFileSync(
          resolve(process.cwd(), registry.readme.uri),
          'utf-8',
        );
        return printReadme(`${registry.slug}`, repoReadmeContent);
      }

      // resolve role
      const role = assureFindRole({ registries, slug: opts.role });
      if (!role)
        ConstraintError.throw(
          `no role named "${opts.role}" in configured registries`,
          {
            role: opts.role,
            registries: registries.map((thisRegistry) => thisRegistry.slug),
            hint: '`rhx list` shows each role of these registries',
          },
        );

      // role-level readme
      const roleReadmeContent = readFileSync(
        resolve(process.cwd(), role.readme.uri),
        'utf-8',
      );
      return printReadme(`${role.slug}`, roleReadmeContent);
    });
};

/**
 * .what = logs a formatted markdown readme block with label
 * .why = standardizes output for registry/role readmes in CLI
 */
const printReadme = (slug: string, markdown: string) => {
  console.log('');
  console.log(`📜 ${slug}.readme`);
  console.log('');
  console.log(indentLines({ text: markdown, prefix: '    ' }));
  console.log('');
};
