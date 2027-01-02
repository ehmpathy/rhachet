import type { Command } from 'commander';

import { invokeRolesMechCost } from './invokeRolesMechCost';
import { invokeRolesMechLedger } from './invokeRolesMechLedger';
import { invokeRolesMechQuarantine } from './invokeRolesMechQuarantine';
import { invokeRolesMechStatistics } from './invokeRolesMechStatistics';

/**
 * .what = adds `roles mech cost | statistics | ledger | quarantine`
 * .why = what spans skills and triggs alike has one word of its own: what each cost, and which are refused
 */
export const invokeRolesMech = (input: { command: Command }): void => {
  const mechCommand = input.command
    .command('mech')
    .description(
      'what the skills of each role cost, and which are quarantined',
    );
  invokeRolesMechCost({ mechCommand });
  invokeRolesMechStatistics({ mechCommand });
  invokeRolesMechLedger({ mechCommand });
  invokeRolesMechQuarantine({ mechCommand });
};
