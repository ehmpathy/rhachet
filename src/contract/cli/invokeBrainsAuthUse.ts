import type { Command } from 'commander';
import { ConstraintError } from 'helpful-errors';
import { now } from 'iso-time';

import { getHomeDir } from '@src/infra/getHomeDir';
import { getOneRepoPath } from '@src/infra/host/getOneRepoPath';

import { renderCliOutput } from './renderCliOutput';
import { withBrainsAuthVerb } from './withBrainsAuthVerb';

/**
 * .what = register `rhx brains auth use`
 * .why = case=3, case=4 — put a parked account to use at a scope, proven by a before and after read
 * .note = `--scope` has no default (F5): a swap of the whole box is never the accident of an absent flag
 * .note = no token reaches stdout in either mode
 */
export const invokeBrainsAuthUse = ({ auth }: { auth: Command }): void =>
  withBrainsAuthVerb<{ account?: string; scope?: string }>({
    auth,
    verb: 'use',
    description: 'put a parked brain account to use at a scope',
    does: 'use',
    options: (command) =>
      command
        .option('--account <email>', 'the parked account to use (required)')
        .option(
          '--scope <scope>',
          'where to use it, required — grove (the box) · repo (every checkout of this repo) · tree (this checkout) · @:<slug> (one clone)',
        )
        .addHelpText(
          'after',
          [
            '',
            'examples',
            '  rhx brains auth use --account b@example.com --scope grove        # every clone with no nearer holder',
            '  rhx brains auth use --account c@example.com --scope @:driver2    # one clone, at its next spawn',
            '  rhx brains auth use --account d@example.com --scope repo         # every worktree of this repo',
            '  rhx brains auth use --account b@example.com --scope tree --output json',
          ].join('\n'),
        ),
    run: async ({ mode, owner, opts }) => {
      // both flags are required, and a scope is never assumed (F5)
      const { BRAIN_AUTH_SCOPE_CHOICES, getOneBrainAuthScopeFromInput } =
        await import(
          '@src/domain.operations/brain/auth/account/holder/getOneBrainAuthScopeFromInput'
        );
      if (!opts.account)
        throw new ConstraintError('no --account supplied', {
          hint: 'rhx brains auth use --account <email> --scope grove   # accounts parked: rhx brains auth get',
        });
      if (!opts.scope)
        throw new ConstraintError('no --scope supplied', {
          scopes: BRAIN_AUTH_SCOPE_CHOICES,
          hint: `rhx brains auth use --account ${opts.account} --scope grove`,
        });
      const scope = getOneBrainAuthScopeFromInput({
        scope: opts.scope,
        cwd: process.cwd(),
      });

      // find the live clones of this repo (case=7); read before the move, so a socket fault here
      //   never follows a mutation that landed
      const { getAllClonesLiveInRepo } = await import(
        '@src/domain.operations/clone/getAllClonesLiveInRepo'
      );
      const repoPath = getOneRepoPath({ from: process.cwd() });
      const clonesLiveInRepo = await getAllClonesLiveInRepo({ repoPath });

      // move the account, proven by the read back
      const { setBrainAuthAccountInUse } = await import(
        '@src/domain.operations/brain/auth/account/setBrainAuthAccountInUse'
      );
      const used = await setBrainAuthAccountInUse({
        owner,
        home: getHomeDir(),
        brain: 'claude',
        email: opts.account,
        scope,
        cwd: process.cwd(),
        env: process.env,
        now: now(),
      });

      // name only the live clones the move reaches: those whose next spawn reads this scope first
      //   (case=4, case=7); a clone with a nearer holder keeps its account
      const { getAllClonesReachedByBrainAuthScope } = await import(
        '@src/domain.operations/brain/auth/account/holder/getAllClonesReachedByBrainAuthScope'
      );
      const { asCloneAddressHuman } = await import(
        '@src/domain.operations/clone/asCloneAddressHuman'
      );
      const clonesReached = getAllClonesReachedByBrainAuthScope({
        home: getHomeDir(),
        brain: 'claude',
        clones: clonesLiveInRepo,
        scope,
      });
      const clonesLive = clonesReached.map((clone) =>
        asCloneAddressHuman(clone),
      );

      // render the compare
      const { asBrainAuthUseTree } = await import(
        '@src/domain.operations/brain/auth/account/asBrainAuthUseTree'
      );
      const { asBrainAuthUseJson } = await import(
        '@src/domain.operations/brain/auth/account/asBrainAuthUseJson'
      );
      console.log(
        renderCliOutput({
          mode,
          tree: asBrainAuthUseTree({ ...used, owner, clonesLive }),
          data: asBrainAuthUseJson({ ...used, owner, clonesLive }),
        }),
      );
    },
  });
