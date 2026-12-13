import type { Command } from 'commander';

import { genContextCli } from '@src/domain.objects/ContextCli';
import { asRoleModDriftReadout } from '@src/domain.operations/mods/asRoleModDriftReadout';
import { asRoleModRefusalsUpgradeReadout } from '@src/domain.operations/mods/asRoleModRefusalsUpgradeReadout';
import { getAllRoleModDriftsOfRepo } from '@src/domain.operations/mods/getAllRoleModDriftsOfRepo';
import { getAllRoleModFaultsOfRepo } from '@src/domain.operations/mods/getAllRoleModFaultsOfRepo';
import { getRoleDeltaTokens } from '@src/domain.operations/roles/deltas/getRoleDeltaTokens';
import { assertUpgradeRoleSpecsUnfocused } from '@src/domain.operations/upgrade/assertUpgradeRoleSpecsUnfocused';
import { execUpgrade } from '@src/domain.operations/upgrade/execUpgrade';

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

        // summary; printed only when it has a line, so an empty one adds no blank lines
        //   .note = a hook sync fault set was already rendered, header and lines, by the sync
        //   itself; this layer only names the next move, on the same stream
        const linesSummary = [
          ...(result.upgradedSelf.local ? ['✨ rhachet upgraded locally'] : []),
          ...(result.upgradedRoles.length > 0
            ? [
                `✨ ${result.upgradedRoles.length} role(s) upgraded: ${result.upgradedRoles.join(', ')}`,
              ]
            : []),
          ...(result.upgradedBrains.length > 0
            ? [
                `✨ ${result.upgradedBrains.length} brain(s) upgraded: ${result.upgradedBrains.join(', ')}`,
              ]
            : []),
          ...(result.upgradedSelf.global?.upgraded
            ? ['✨ rhachet upgraded globally']
            : []),
          ...(result.hookErrors.length > 0
            ? [
                '🥥 hint',
                '   └─ hooks did not land — fix the hook sync faults above, then rerun `rhx upgrade`',
              ]
            : []),
        ];
        if (linesSummary.length > 0)
          console.log(['', ...linesSummary, ''].join('\n'));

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
