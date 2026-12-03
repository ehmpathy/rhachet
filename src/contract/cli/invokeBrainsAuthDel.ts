import type { Command } from 'commander';
import { ConstraintError } from 'helpful-errors';

import { getHomeDir } from '@src/infra/getHomeDir';

import { renderCliOutput } from './renderCliOutput';
import { withBrainsAuthVerb } from './withBrainsAuthVerb';

/**
 * .what = register `rhx brains auth del`
 * .why = case=12 — forget a parked account: its keyrack token and its record
 * .note = plan by default; `--mode apply` forgets
 * .note = refused while a scope holds the account; it forgets, and never revokes at the provider
 * .note = no token reaches stdout in either mode
 */
export const invokeBrainsAuthDel = ({ auth }: { auth: Command }): void =>
  withBrainsAuthVerb<{ account?: string; mode?: string }>({
    auth,
    verb: 'del',
    description:
      'forget a parked brain account — its keyrack token and its record',
    does: 'forget',
    options: (command) =>
      command
        .option('--account <email>', 'the parked account to forget (required)')
        .option('--mode <mode>', 'plan (default) or apply', 'plan')
        .addHelpText(
          'after',
          [
            '',
            'examples',
            '  rhx brains auth del --account d@example.com                 # plan, what would be forgotten',
            '  rhx brains auth del --account d@example.com --mode apply    # forget it',
            '',
            'an account in use at a scope is refused; move each scope to another account first',
          ].join('\n'),
        ),
    run: async ({ mode, owner, opts }) => {
      // the account is required, and the mode is one of two
      if (!opts.account)
        throw new ConstraintError('no --account supplied', {
          hint: 'rhx brains auth del --account <email>   # accounts parked: rhx brains auth get',
        });
      if (opts.mode !== 'plan' && opts.mode !== 'apply')
        throw new ConstraintError('--mode must be plan or apply', {
          mode: opts.mode,
          hint: `rhx brains auth del --account ${opts.account} --mode plan`,
        });
      const delMode: 'plan' | 'apply' = opts.mode;

      // forget the account, or plan to
      const { delBrainAuthAccount } = await import(
        '@src/domain.operations/brain/auth/account/delBrainAuthAccount'
      );
      const deleted = await delBrainAuthAccount({
        owner,
        home: getHomeDir(),
        brain: 'claude',
        email: opts.account,
        cwd: process.cwd(),
        mode: delMode,
      });

      // render the result
      const { asBrainAuthDelTree } = await import(
        '@src/domain.operations/brain/auth/account/asBrainAuthDelTree'
      );
      const { asBrainAuthDelJson } = await import(
        '@src/domain.operations/brain/auth/account/asBrainAuthDelJson'
      );
      const shown = { ...deleted, owner, mode: delMode };
      console.log(
        renderCliOutput({
          mode,
          tree: asBrainAuthDelTree(shown),
          data: asBrainAuthDelJson(shown),
        }),
      );
    },
  });
