import type { Command } from 'commander';
import { ConstraintError } from 'helpful-errors';

import { CLAUDE_AUTH_SLOT } from '@src/domain.operations/brain/auth/account/claude/claudeAuthSlot';
import { getHomeDir } from '@src/infra/getHomeDir';

import { renderCliOutput } from './renderCliOutput';
import { withBrainsAuthVerb } from './withBrainsAuthVerb';

/**
 * .what = register `rhx brains auth set`
 * .why = case=1 — a human approves a year-long token for an account once, and rhachet parks it in
 *   the keyrack; case=6 — a clone or a pipe is refused at once, never left on a prompt
 * .note = `--account <email>` is required: the profile read with the new token must name it, or
 *   naught is parked
 * .note = no token reaches stdout in either mode; the approval url goes to stderr
 */
export const invokeBrainsAuthSet = ({ auth }: { auth: Command }): void =>
  withBrainsAuthVerb<{ account?: string }>({
    auth,
    verb: 'set',
    description:
      'mint a year-long token for a brain account, and park it in the keyrack',
    does: 'mint a token for',
    options: (command) =>
      command
        .option(
          '--account <email>',
          'the account to mint for, required; a token for any other is refused',
        )
        .addHelpText(
          'after',
          [
            '',
            'examples',
            '  rhx brains auth set --account b@example.com                  # approve once in the browser; the token parks in the keyrack',
            '  rhx brains auth set --account b@example.com --output json    # for a machine to parse',
          ].join('\n'),
        ),
    run: async ({ mode, owner, opts }) => {
      // the account is required: the mint is proven against it
      if (!opts.account)
        throw new ConstraintError('no --account supplied', {
          hint: 'rhx brains auth set --account <email>',
        });

      // refuse before any prompt when no human can answer it
      const { assertBrainAuthLoginHasHuman } = await import(
        '@src/domain.operations/brain/auth/account/assertBrainAuthLoginHasHuman'
      );
      assertBrainAuthLoginHasHuman({
        email: opts.account,
        owner,
        isStdinTTY: !!process.stdin.isTTY,
        isStderrTTY: !!process.stderr.isTTY,
        env: process.env,
      });

      // mint, prove, and park
      const { setBrainAuthAccount } = await import(
        '@src/domain.operations/brain/auth/account/setBrainAuthAccount'
      );
      const parked = await setBrainAuthAccount({
        owner,
        email: opts.account,
        home: getHomeDir(),
      });

      // name the keyrack key the token was parked under, at reach = the email
      const { asBrainAuthSetTree } = await import(
        '@src/domain.operations/brain/auth/account/asBrainAuthSetTree'
      );
      const { asBrainAuthSetJson } = await import(
        '@src/domain.operations/brain/auth/account/asBrainAuthSetJson'
      );
      // the mint needs no brain cli; a spawn on the token does, so its absence is noted, never refused
      const { isBrainCliInstalled } = await import(
        '@src/domain.operations/brain/isBrainCliInstalled'
      );
      const brainCliFound = isBrainCliInstalled({
        brain: parked.account.brain,
        env: process.env,
      });
      const shown = {
        ...parked,
        owner,
        key: CLAUDE_AUTH_SLOT.slug,
        brainCliFound,
      };
      console.log(
        renderCliOutput({
          mode,
          tree: asBrainAuthSetTree(shown),
          data: asBrainAuthSetJson(shown),
        }),
      );
    },
  });
