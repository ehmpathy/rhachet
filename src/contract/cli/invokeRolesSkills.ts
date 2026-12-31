import type { Command } from 'commander';

import { asSkillAddress } from '@src/domain.operations/mech/address/asSkillAddress';
import { getAllMechsOfRepo } from '@src/domain.operations/mech/budget/getAllMechsOfRepo';
import { asCountText } from '@src/utils/asCountText';

import { asRoleRefOfFlag } from './asRoleRefOfFlag';
import { invokeRolesSkillsKeepers } from './invokeRolesSkillsKeepers';
import { withMechVerb } from './withMechVerb';

/**
 * .what = adds `roles skills get`: each skill that the roles here have; and `roles skills keepers`
 * .why = the tree a reader types is the tree there is: skills sit beside the triggs that run them (F58)
 *
 * .note = `rhx list` shows the same skills, cut short per role. this one shows each, and says which are keepers
 */
export const invokeRolesSkills = (input: { command: Command }): void => {
  const command = input.command
    .command('skills')
    .description('the skills that the roles here have, and what they keep up');
  command
    .command('get')
    .description('each skill, by role, and which of them are keepers')
    .option('--role <role>', 'its bare name, or <repo>/<role>')
    .option('--output <tree|json>', 'for a person, or for a machine', 'tree')
    .addHelpText(
      'after',
      '\nexample\n  $ rhx roles skills get --role mechanic\n',
    )
    .action(async (flags: { role?: string; output?: string }) =>
      withMechVerb({ command, flags }, async ({ cli, tree }) => {
        const role = asRoleRefOfFlag(
          { raw: flags.role, scope: 'tree' },
          { gitroot: tree.tree },
        );
        const { roles } = await getAllMechsOfRepo({}, cli);
        const picked = roles.filter(
          ({ ref, mechs }) =>
            mechs.skills.length > 0 &&
            (role === null ||
              (ref.repo === role.repo && ref.role === role.role)),
        );
        const skills = picked.flatMap(({ mechs }) => mechs.skills);
        return {
          head: '🔭 roles skills get',
          nodes: [
            asCountText({ count: skills.length, of: 'skill' }),
            ...picked.flatMap(({ ref, mechs }) => [
              {
                text: `repo=${ref.repo}/role=${ref.role}`,
                below: mechs.skills.flatMap(({ slug, keeper }) => [
                  keeper ? `${slug} · keeper, since ${keeper.reason}` : slug,
                ]),
              },
            ]),
          ],
          data: {
            tree: tree.tree,
            skills: skills.flatMap((one) => [
              {
                address: asSkillAddress({ ...one, skill: one.slug }),
                path: one.path,
                keeper: one.keeper,
                budget: one.budget,
              },
            ]),
          },
        };
      }),
    );
  invokeRolesSkillsKeepers({ skillsCommand: command });
};
