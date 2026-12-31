import type { Command } from 'commander';
import { ConstraintError } from 'helpful-errors';
import { getGitRepoRoot } from 'rhachet-artifact-git';

import type { RoleRegistry } from '@src/domain.objects';
import { getActorsPublishedOfRegistry } from '@src/domain.operations/actor/manifest/getActorsPublishedOfRegistry';
import { assertRegistryHasNoContentDefects } from '@src/domain.operations/manifest/assertRegistryHasNoContentDefects';
import { assertRegistryHooksNoNpx } from '@src/domain.operations/manifest/assertRegistryHooksNoNpx';
import { assertRegistryHooksNoRoleBoot } from '@src/domain.operations/manifest/assertRegistryHooksNoRoleBoot';
import { assertRegistryRolesSound } from '@src/domain.operations/manifest/assertRegistryRolesSound';
import { assertRegistrySkillsExecutable } from '@src/domain.operations/manifest/assertRegistrySkillsExecutable';
import { assertRegistryWithinBudget } from '@src/domain.operations/manifest/assertRegistryWithinBudget';
import {
  castIntoRoleRegistryManifest,
  serializeRoleRegistryManifest,
} from '@src/domain.operations/manifest/castIntoRoleRegistryManifest';
import { findsertPackageJsonManifestConfig } from '@src/domain.operations/manifest/findsertPackageJsonManifestConfig';
import { setMechFileOfRole } from '@src/domain.operations/mech/manifest/setMechFileOfRole';
import { getOwnRhachetVersion } from '@src/domain.operations/upgrade/getOwnRhachetVersion';

import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { relative, resolve } from 'node:path';

/**
 * .what = adds the "repo introspect" command to the CLI
 * .why = enables generation of rhachet.repo.yml from getRoleRegistry export
 *
 * .note = this command runs inside a rhachet-roles-* package
 */
export const invokeRepoIntrospect = ({
  program,
}: {
  program: Command;
}): void => {
  const repoCommand = program
    .command('repo')
    .description('repository management commands');

  repoCommand
    .command('introspect')
    .description(
      'generate rhachet.repo.yml from package getRoleRegistry export',
    )
    .option(
      '-o, --output <path>',
      'output path (default: rhachet.repo.yml, use "-" for stdout)',
      'rhachet.repo.yml',
    )
    .action(async (options: { output: string }) => {
      const cwd = process.cwd();
      const gitRoot = await getGitRepoRoot({ from: cwd });

      // read package.json to get package name
      const packageJsonPath = resolve(gitRoot, 'package.json');
      const packageJson = JSON.parse(readFileSync(packageJsonPath, 'utf8'));
      const packageName: string = packageJson.name;

      // fail fast if not a rhachet-roles-* package
      if (!packageName.startsWith('rhachet-roles-'))
        throw new ConstraintError(
          `repo introspect must be run inside a rhachet-roles-* package`,
          { packageName },
        );

      // load getRoleRegistry from the package entry point directly
      console.log(``);
      console.log(`🔭 load getRoleRegistry from ${packageName}...`);

      // resolve entry point from package.json main field (default to index.js)
      const entryPoint: string = packageJson.main ?? 'index.js';
      const entryPath = resolve(gitRoot, entryPoint);

      // use createRequire from gitRoot to load the entry point directly
      const localRequire = createRequire(resolve(gitRoot, 'package.json'));
      const packageExports: { getRoleRegistry?: () => RoleRegistry } =
        localRequire(entryPath);

      // fail fast if getRoleRegistry not exported
      if (!packageExports.getRoleRegistry)
        throw new ConstraintError(`package does not export getRoleRegistry`, {
          packageName,
        });

      const registry = packageExports.getRoleRegistry();

      // fail fast if any skills are not executable
      assertRegistrySkillsExecutable({ registry });

      // fail fast if any hooks use forbidden npx/bunx patterns
      assertRegistryHooksNoNpx({ registry });

      // fail fast if any role boots itself from a hook; boot.md renders every linked role
      assertRegistryHooksNoRoleBoot({ registry });

      // fail fast if any role would ship a content defect: a consumer cannot repair it, so the
      //   supplier's build is the one place it is caught
      await assertRegistryHasNoContentDefects({ registry, dirRepo: gitRoot });

      // refuse each fault that a repo could only live with, all of them at once
      const rhachet = { version: getOwnRhachetVersion() };
      assertRegistryRolesSound({ registry, rhachet });

      // fail fast if any role's boot payload exceeds the budget it declares
      //
      // .why = gate 1 of `0.wish.md` requirement 9. it is the only gate whose spec is
      //   writable by construction, so the refusal lands on the author's own git-tracked
      //   file — before publish, rather than on a consumer who cannot edit it.
      await assertRegistryWithinBudget({ registry, dirRepo: gitRoot });

      // generate manifest
      console.log(``);
      console.log(`✨ Generate manifest for "${registry.slug}"...`);

      // read the actors the registry publishes, if any; refuses an `ambient:` (F9)
      const actors = getActorsPublishedOfRegistry({ registry });

      const manifest = castIntoRoleRegistryManifest({
        registry,
        packageRoot: gitRoot,
        actors,
      });
      const yaml = serializeRoleRegistryManifest({ manifest });

      // output to stdout or file
      if (options.output === '-') {
        console.log(``);
        console.log(yaml);
      } else {
        // write each role's `mech.yml` first, so the manifest never names a file that is not there
        const mechFiles = registry.roles.flatMap(
          (role) => setMechFileOfRole({ role, rhachet }) ?? [],
        );

        const outputPath = resolve(cwd, options.output);
        writeFileSync(outputPath, yaml, 'utf8');
        console.log(`   + ${options.output}`);
        for (const mechFile of mechFiles)
          console.log(`   + ${relative(gitRoot, mechFile.path)}`);

        // findsert manifest config into package.json
        const { changed, additions } = findsertPackageJsonManifestConfig({
          packageJson,
        });
        for (const addition of additions) {
          console.log(`   + ${addition}`);
        }
        if (changed) {
          writeFileSync(
            packageJsonPath,
            JSON.stringify(packageJson, null, 2) + '\n',
            'utf8',
          );
        }

        console.log(``);
        console.log(
          `🌊 Done, rhachet.repo.yml generated with ${registry.roles.length} role(s)`,
        );
        console.log(``);
      }
    });
};
