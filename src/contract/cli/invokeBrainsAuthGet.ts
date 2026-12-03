import type { Command } from 'commander';
import { now } from 'iso-time';

import { getHomeDir } from '@src/infra/getHomeDir';

import { renderCliOutput } from './renderCliOutput';
import { withBrainsAuthVerb } from './withBrainsAuthVerb';

/**
 * .what = register `rhx brains auth get`
 * .why = case=2 — per account, where it is in use, each usage window, its used share, its reset,
 *   saved resets, and its token's lapse; `--output json` feeds the pool rotation (#575)
 * .note = a read writes no token and no holder (case=9); poll as often as the pool needs
 * .note = `--account <email>` reads one account (default `@all`)
 * .note = no token reaches stdout in either mode
 */
export const invokeBrainsAuthGet = ({ auth }: { auth: Command }): void =>
  withBrainsAuthVerb<{ account?: string }>({
    auth,
    verb: 'get',
    description:
      'show each parked brain account — where it is in use, its usage windows, saved resets, and token lapse',
    does: 'read',
    options: (command) =>
      command
        .option(
          '--account <email>',
          'one parked account to read, or @all for every one',
          '@all',
        )
        .addHelpText(
          'after',
          [
            '',
            'examples',
            '  rhx brains auth get                             # every account, as a table',
            '  rhx brains auth get --account a@example.com     # one account',
            '  rhx brains auth get --output json               # for a machine to parse',
            '',
            'a read writes no token — each year-long token is read as it is, one usage call per account',
          ].join('\n'),
        ),
    run: async ({ mode, owner, opts }) => {
      // read every account, through the lazy load of the auth ops
      const { getAllBrainAuthUsage } = await import(
        '@src/domain.operations/brain/auth/account/getAllBrainAuthUsage'
      );
      const { asBrainAuthUsageTree } = await import(
        '@src/domain.operations/brain/auth/account/asBrainAuthUsageTree'
      );
      const { asBrainAuthUsageJson } = await import(
        '@src/domain.operations/brain/auth/account/asBrainAuthUsageJson'
      );
      const moment = now();
      const { usages, keyrack } = await getAllBrainAuthUsage({
        owner,
        home: getHomeDir(),
        brain: 'claude',
        account: opts.account ?? '@all',
        cwd: process.cwd(),
        env: process.env,
        now: moment,
      });

      console.log(
        renderCliOutput({
          mode,
          tree: asBrainAuthUsageTree({ usages, keyrack, owner, now: moment }),
          data: asBrainAuthUsageJson({ usages, keyrack, owner }),
        }),
      );

      // the table is out; now keep each answered week, so a later read that fails still shows it
      //   (case=11 [t0]). a fault here fails loud, but never hides the table (r7)
      const { setBrainAuthAccountsWeekLast } = await import(
        '@src/domain.operations/brain/auth/account/record/setBrainAuthAccountsWeekLast'
      );
      await setBrainAuthAccountsWeekLast({
        home: getHomeDir(),
        brain: 'claude',
        usages,
        now: moment,
      });

      // the table is out; the exit names who must fix a read that reached no account (case=11)
      const { assertBrainAuthUsageReadable } = await import(
        '@src/domain.operations/brain/auth/account/assertBrainAuthUsageReadable'
      );
      assertBrainAuthUsageReadable({ usages, owner });
    },
  });
