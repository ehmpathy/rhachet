import type { Command } from 'commander';

import { daoMechKindsLeftOut } from '@src/access/daos/daoMechKindsLeftOut';
import { genContextCli } from '@src/domain.objects/ContextCli';
import { asMechKindsOfFlag } from '@src/domain.operations/mech/sync/asMechKindsOfFlag';
import { asRoleModDriftReadout } from '@src/domain.operations/mods/asRoleModDriftReadout';
import { asRoleModRefusalsUpgradeReadout } from '@src/domain.operations/mods/asRoleModRefusalsUpgradeReadout';
import { getAllRoleModDriftsOfRepo } from '@src/domain.operations/mods/getAllRoleModDriftsOfRepo';
import { getAllRoleModFaultsOfRepo } from '@src/domain.operations/mods/getAllRoleModFaultsOfRepo';
import { getRoleDeltaTokens } from '@src/domain.operations/roles/deltas/getRoleDeltaTokens';
import { assertUpgradeRoleSpecsUnfocused } from '@src/domain.operations/upgrade/assertUpgradeRoleSpecsUnfocused';
import { execUpgrade } from '@src/domain.operations/upgrade/execUpgrade';

import { existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = adds the "upgrade" command to the CLI
 * .why = enables upgrade of rhachet, role, and brain packages to latest versions
 */
export const invokeUpgrade = ({ program }: { program: Command }): void => {
  program
    .command('upgrade')
    .description(
      'upgrade rhachet, role, and/or brain packages to latest versions',
    )
    .option('--self', 'upgrade rhachet itself')
    .option(
      '--roles <roles...>',
      'role specifiers to upgrade (* for all installed)',
    )
    .option(
      '--brains <brains...>',
      'brain specifiers to upgrade (* for all installed)',
    )
    .option(
      '--which <which>',
      'which installs to upgrade: local, global, or both',
    )
    .action(
      async (options: {
        self?: boolean;
        roles?: string[];
        brains?: string[];
        which?: 'local' | 'global' | 'both';
      }) => {
        const context = await genContextCli({ cwd: process.cwd() });

        // flatten via the shared `--roles` tokenizer: decodes the argv sentinel
        // and accepts both the space form (`a b`) and comma form (`a,b`), so no
        // `--roles` consumer is left un-decoded (uniform per rule.require.roles-flag-dual-format)
        const roleSpecs = options.roles
          ? getRoleDeltaTokens({ raw: options.roles })
          : undefined;

        // a focus is no package; refuse it before any install, with the package form as fix
        if (roleSpecs) assertUpgradeRoleSpecsUnfocused({ roleSpecs });

        const result = await execUpgrade(
          {
            self: options.self,
            roleSpecs,
            brainSpecs: options.brains,
            which: options.which,
          },
          context,
        );

        // summary
        console.log('');
        if (result.upgradedSelf.local) {
          console.log('✨ rhachet upgraded locally');
        }
        if (result.upgradedRoles.length > 0) {
          console.log(
            `✨ ${result.upgradedRoles.length} role(s) upgraded: ${result.upgradedRoles.join(', ')}`,
          );
        }
        if (result.upgradedBrains.length > 0) {
          console.log(
            `✨ ${result.upgradedBrains.length} brain(s) upgraded: ${result.upgradedBrains.join(', ')}`,
          );
        }
        if (result.upgradedSelf.global?.upgraded) {
          console.log('✨ rhachet upgraded globally');
        }
        // a hook sync fault set was already rendered, header and rows, by the sync itself;
        //   this layer only names the next move, on the same stream as those rows
        if (result.hookErrors.length > 0)
          console.log(
            'hint: hooks did not land — fix the hook sync faults above, then rerun `rhx upgrade`',
          );
        console.log('');

        // a role's new version may have other budgets, crons, socks, and keepers: they are as it declares them by now
        // a global-only upgrade moved no local package, so it leaves the local mechs as they are
        if (
          options.which !== 'global' &&
          existsSync(join(context.gitroot, '.agent'))
        ) {
          const { syncAndReportRoleMechs } = await import(
            '@src/domain.operations/mech/sync/syncAndReportRoleMechs'
          );
          await syncAndReportRoleMechs(
            {
              kinds: asMechKindsOfFlag({
                flag: null,
                leftOut: daoMechKindsLeftOut.get({ tree: context.gitroot }),
              }),
              faultsPrior: result.broke,
              args: process.argv.slice(2),
            },
            context,
          );
        }

        // a mod pinned to the version this upgrade moved off is named, to re-read (usecase 5)
        const { drifts } = getAllRoleModDriftsOfRepo({}, context);
        for (const drift of drifts) {
          console.log('🧢 the modded role moved');
          console.log(asRoleModDriftReadout(drift).join('\n'));
          console.log('');
        }

        // every mod fault the next stop holds on is named here too, from the stop's own sweep;
        //   the upgrade landed, so it sets no exit
        const faults = await getAllRoleModFaultsOfRepo({}, context);
        const linesRefused = asRoleModRefusalsUpgradeReadout({ faults });
        if (linesRefused.length > 0) {
          console.log(linesRefused.join('\n'));
          console.log('');
        }

        // exit by the brain dir sync's own rule: 2 for a human fix, 1 for a malfunction
        if (result.bootsExitCode !== 0) process.exit(result.bootsExitCode);

        // a hook sync fault is a malfunction, never a clean exit
        if (result.hookErrors.length > 0) process.exit(1);
      },
    );
};
