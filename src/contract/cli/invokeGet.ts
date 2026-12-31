import type { Command } from 'commander';
import { ConstraintError } from 'helpful-errors';

import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import { asSkillAddress } from '@src/domain.operations/mech/address/asSkillAddress';
import { asTriggOfAddress } from '@src/domain.operations/mech/address/asTriggOfAddress';
import {
  getAllMechsOfRepo,
  type MechsOfRepo,
} from '@src/domain.operations/mech/budget/getAllMechsOfRepo';
import { genMechTreeDir } from '@src/domain.operations/mech/invocation/genMechTreeDir';
import { getOneMechReportSpan } from '@src/domain.operations/mech/report/getOneMechReportSpan';
import { asMechEntriesReadout } from '@src/domain.operations/mech/triggs/asMechEntriesReadout';
import { getAllMechEntriesSeen } from '@src/domain.operations/mech/triggs/getAllMechEntriesSeen';
import { getAllRoleTriggsOfRepo } from '@src/domain.operations/mech/triggs/getAllRoleTriggsOfRepo';

import { asMechPickOfFlags } from './asMechPickOfFlags';
import { withMechVerb } from './withMechVerb';

/**
 * .what = adds `rhx get <address>`: what runs there, how each went last, and what refuses it
 * .why = each message names a skill or a trigg by its address, so one command takes any of them (`[i002]`)
 *
 * .note = a skill's bare name works where one role alone has it, as it does for each flag
 */
export const invokeGet = ({ program }: { program: Command }): void => {
  const command = program
    .command('get')
    .description('what runs at an address, how it went last, and what stops it')
    .argument(
      '<address>',
      'hook://brain.<event>, cron://<period>, sock://<stream>, or a skill, by its name or its skill://… address',
    )
    .option('--output <tree|json>', 'for a person, or for a machine', 'tree')
    .addHelpText(
      'after',
      '\nexample\n  $ rhx get hook://brain.onStop\n  $ rhx get git.commit.set\n',
    );
  command.action(async (raw: string, flags: { output?: string }) =>
    withMechVerb({ command, flags }, async (context) => {
      const address = asAddressOfWord({ raw }, context.cli);
      const { tree, now, by, cli } = context;
      const mechs = await getAllMechsOfRepo({}, cli);
      const { entries, hooks } = await getAllRoleTriggsOfRepo(
        { mechs, actor: by.actor },
        cli,
      );
      const { since } = getOneMechReportSpan({ span: 'P7D', now });
      const seen = await getAllMechEntriesSeen(
        { address, entries, since, now },
        { tree, dir: genMechTreeDir({ gitroot: tree.tree }) },
      );
      const ban = mechs.bans.find((one) => one.source === address) ?? null;
      const keeper = getOneKeeperOf({ address, mechs });
      return {
        head: `🔭 get ${address}`,
        nodes: [
          ...(keeper ? [`keeper, since ${keeper.reason}`] : []),
          ...(ban ? [`forbidden in this repo, since ${ban.reason}`] : []),
          ...(address.startsWith('hook://') && hooks === 'none'
            ? ['no hook is installed here · rhx init installs each']
            : []),
          ...(seen.length > 0
            ? [
                {
                  text: 'entries',
                  below: asMechEntriesReadout({ address, seen, now }),
                },
              ]
            : ['naught here runs on it']),
        ],
        data: { address, tree: tree.tree, ban, keeper, entries: seen },
      };
    }),
  );
};

/** what a person typed → the one address it is of, or a refusal that says what to type */
const asAddressOfWord = (
  input: { raw: string },
  context: { gitroot: string },
): string => {
  const { raw } = input;
  const [scheme] = raw.split('://');
  if (raw.includes('://') && scheme !== 'skill' && scheme !== 'shell') {
    const { trigg, lack } = asTriggOfAddress({ address: raw });
    if (trigg) return trigg.address;
    throw new ConstraintError(lack, {
      hint: 'see each one here with: rhx roles triggs get',
    });
  }
  return asMechPickOfFlags({ skill: raw }, context).skill ?? raw;
};

const getOneKeeperOf = (input: {
  address: string;
  mechs: MechsOfRepo;
}): { reason: string } | null => {
  const { address, mechs } = input;
  if (asMechOfAddress({ address })?.kind !== 'skill') return null;
  return (
    mechs.roles
      .flatMap(({ mechs: { skills } }) => skills)
      .find((one) => asSkillAddress({ ...one, skill: one.slug }) === address)
      ?.keeper ?? null
  );
};
