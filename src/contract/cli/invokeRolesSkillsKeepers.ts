import type { Command } from 'commander';
import { ConstraintError } from 'helpful-errors';

import { asMechName } from '@src/domain.operations/mech/address/asMechName';
import { getAllMechsOfRepo } from '@src/domain.operations/mech/budget/getAllMechsOfRepo';
import { asMechKeeperReadout } from '@src/domain.operations/mech/keepers/asMechKeeperReadout';
import {
  type ContextMechKeeper,
  genContextMechKeeper,
} from '@src/domain.operations/mech/keepers/genContextMechKeeper';
import { getAllMechKeepers } from '@src/domain.operations/mech/keepers/getAllMechKeepers';
import { setMechKeeperBoxShut } from '@src/domain.operations/mech/keepers/setMechKeeperBoxShut';
import {
  getAllMechKeepersOfRoles,
  type MechKeeperFound,
} from '@src/domain.operations/mech/report/getAllMechKeepersOfRoles';
import { asCountText } from '@src/utils/asCountText';
import type { TreeNode } from '@src/utils/asTreeNodeLines';

import { asMechPickOfFlags } from './asMechPickOfFlags';
import type { ContextMechVerb } from './genContextMechVerb';
import { getOneMechTreeDirOfVerb } from './getOneMechTreeDirOfVerb';
import { withMechVerb } from './withMechVerb';

interface KeepersFlags {
  skill?: string;
  output?: string;
}

/**
 * .what = adds `roles skills keepers get | del`
 * .why = what a keeper left up is seen, and ended, by whoever finds it, with no word of the engine that runs it
 *
 * .note = `del` acts at once: the next call of that keeper starts it again, so naught is lost by it
 */
export const invokeRolesSkillsKeepers = (input: {
  skillsCommand: Command;
}): void => {
  const command = input.skillsCommand
    .command('keepers')
    .description('the skills that keep a process up: get, or del');
  const addVerb = (verb: {
    name: string;
    about: string;
    sample: string;
  }): Command =>
    command
      .command(verb.name)
      .description(verb.about)
      .option('--skill <skill>', 'its bare name, or its whole address')
      .option('--output <tree|json>', 'for a person, or for a machine', 'tree')
      .addHelpText('after', `\nexample\n  $ ${verb.sample}\n`);

  addVerb({
    name: 'get',
    about: 'each keeper, why it is one, and what it uses against its limits',
    sample: 'rhx roles skills keepers get',
  }).action(async (flags: KeepersFlags) =>
    withMechVerb({ command, flags }, async (context) => {
      const { now } = context;
      const { keeper, picked } = await getAllPicked({ flags }, context);
      const all = getAllMechKeepers({ keepers: picked, now }, keeper);
      return {
        head: '⚡ roles skills keepers get',
        nodes:
          all.length === 0
            ? ['no skill here is a keeper']
            : all.flatMap((seen) => [asMechKeeperReadout({ seen, now })]),
        data: { tree: context.tree.tree, keepers: all },
      };
    }),
  );

  addVerb({
    name: 'del',
    about:
      'end at once, with no plan first, what one keeper, named by --skill, keeps up, till its next call',
    sample: 'rhx roles skills keepers del --skill tide.feed',
  }).action(async (flags: KeepersFlags) =>
    withMechVerb({ command, flags }, async (context) => {
      if (flags.skill === undefined)
        throw new ConstraintError('which keeper? name it', {
          hint: 'use --skill <skill>. each one: rhx roles skills keepers get',
        });
      const { now } = context;
      const { keeper, picked } = await getAllPicked({ flags }, context);
      const [before] = getAllMechKeepers({ keepers: picked, now }, keeper);
      if (!before) return throwNoKeeper({ skill: flags.skill });
      const { skill } = before;
      const settled = await setMechKeeperBoxShut({ skill, now }, keeper);
      const strikes = (settled?.breaches ?? []).filter(
        (one) => one.kind === 'strike',
      );
      const name = asMechName({ address: skill });
      const nodes: TreeNode[] = [
        before.box.kind === 'up'
          ? 'ended = all that it kept up'
          : 'ended = none, since naught of it was up',
        ...(settled && settled.faults.length === 0
          ? [`naught else can start it meanwhile · rhx ${name} does`]
          : []),
        ...(strikes.length > 0
          ? [
              {
                text: `${asCountText({ count: strikes.length, of: 'strike' })} first, for what broke in it since anyone looked`,
                below: [`rhx roles mech ledger --skill ${name}`],
              },
            ]
          : []),
        ...(settled && settled.faults.length > 0
          ? [
              {
                text: '👉 it may come back, since not all was done',
                below: settled.faults,
              },
            ]
          : []),
      ];
      return {
        head: '⚡ roles skills keepers del',
        nodes: [{ text: skill, below: nodes }],
        data: { skill, before: before.box, settled },
      };
    }),
  );
};

/**
 * .what = the keepers of this worktree that a flag picks, and where their boxes are
 */
const getAllPicked = async (
  input: { flags: KeepersFlags },
  context: ContextMechVerb,
): Promise<{ keeper: ContextMechKeeper; picked: MechKeeperFound[] }> => {
  const { skill } = asMechPickOfFlags(
    { skill: input.flags.skill },
    context.cli,
  );
  const { roles } = await getAllMechsOfRepo({}, context.cli);
  const all = getAllMechKeepersOfRoles({ roles });
  const picked = all.filter((one) => skill === null || one.skill === skill);
  if (skill !== null && picked.length === 0) return throwNoKeeper({ skill });

  // a box with no runtime dir is told how to have one; one with a dir may lack a part of the kernel's tree
  getOneMechTreeDirOfVerb(context);
  const keeper = genContextMechKeeper({ gitroot: context.tree.tree });
  if (keeper) return { keeper, picked };
  throw new ConstraintError('a keeper needs a systemd of your own', {
    lack: 'a part of the cgroup tree that is yours',
    hint: 'log in as that person, or make one that stays with: loginctl enable-linger',
  });
};

const throwNoKeeper = (input: { skill: string }): never => {
  throw new ConstraintError('that skill is no keeper here', {
    skill: input.skill,
    hint: 'each one: rhx roles skills keepers get. one whose role is gone is ended by: rhx init',
  });
};
