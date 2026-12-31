import type { Command } from 'commander';

import type { ContextConfigOfUsage } from '@src/domain.operations/config/ContextConfigOfUsage';

import { invokeRolesBoot } from './invokeRolesBoot';
import { invokeRolesBootCost, invokeRolesCost } from './invokeRolesCost';
import { invokeRolesInit } from './invokeRolesInit';
import { invokeRolesLink } from './invokeRolesLink';

/**
 * .what = adds the "roles" command to the CLI with subcommands
 * .why = manages role resources (briefs, skills, inits) in .agent/ directory structure
 * .how = registers "link", "init", "boot", and "cost" subcommands under "roles"
 *
 * .note = link/init subcommands use implicit registries (from packages)
 * .note = boot/cost subcommands work directly from .agent/ filesystem
 * .note = `skills`, `triggs`, and `mech` are added by the entry, which loads each only where it is called
 *   (`getAllRolesVerbLoaders`)
 */
export const invokeRoles = (
  { program }: { program: Command },
  context: ContextConfigOfUsage,
): void => {
  const rolesCommand = program
    .command('roles')
    .description(
      'manage what each role here has (link, init, boot, cost, skills, triggs, mech)',
    );

  invokeRolesLink({ command: rolesCommand }, context);
  invokeRolesInit({ command: rolesCommand }, context);
  const { bootCommand } = invokeRolesBoot({ command: rolesCommand });
  invokeRolesBootCost({ bootCommand });
  invokeRolesCost({ command: rolesCommand });
};
