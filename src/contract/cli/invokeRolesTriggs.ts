import type { Command } from 'commander';

import type { RoleTriggKind } from '@src/domain.objects/RoleTrigg';
import { getAllMechsOfRepo } from '@src/domain.operations/mech/budget/getAllMechsOfRepo';
import { asRoleTriggNodes } from '@src/domain.operations/mech/triggs/asRoleTriggNodes';
import { getAllRoleTriggsOfRepo } from '@src/domain.operations/mech/triggs/getAllRoleTriggsOfRepo';

import { asRoleRefOfFlag } from './asRoleRefOfFlag';
import { withMechVerb } from './withMechVerb';

/** each kind, by the word it has on the cli */
interface KindOnCli {
  word: string;
  kind: RoleTriggKind;
  about: string;
}
const KINDS: KindOnCli[] = [
  { word: 'hooks', kind: 'hook', about: 'on an event of the brain' },
  { word: 'crons', kind: 'cron', about: 'on a schedule' },
  { word: 'socks', kind: 'sock', about: 'on a stream of events' },
];

/**
 * .what = adds `roles triggs get`, and `get` for each of its kinds alone
 * .why = "what runs in this worktree on its own?"
 */
export const invokeRolesTriggs = (input: { command: Command }): void => {
  const command = input.command
    .command('triggs')
    .description('what runs a skill with no one there to call it');
  addGet({ command, call: 'roles triggs get', of: KINDS });
  for (const one of KINDS)
    addGet({
      command: command
        .command(one.word)
        .description(`the skills that run ${one.about}`),
      call: `roles triggs ${one.word} get`,
      of: [one],
    });
};

const addGet = (input: {
  command: Command;

  /** how a person types it */
  call: string;

  /** the kinds it shows */
  of: KindOnCli[];
}): void => {
  const { command, call, of } = input;
  const kinds = of.flatMap(({ kind }) => [kind]);
  command
    .command('get')
    .description(
      `each skill that runs ${of.flatMap(({ about }) => [about]).join(', or ')}`,
    )
    .option('--role <role>', 'its bare name, or <repo>/<role>')
    .option('--output <tree|json>', 'for a person, or for a machine', 'tree')
    .addHelpText('after', `\nexample\n  $ rhx ${call}\n`)
    .action(async (flags: { role?: string; output?: string }) =>
      withMechVerb({ command, flags }, async ({ cli, tree, by }) => {
        const role = asRoleRefOfFlag(
          { raw: flags.role, scope: 'tree' },
          { gitroot: tree.tree },
        );
        const mechs = await getAllMechsOfRepo({}, cli);
        const { triggs, hooks } = await getAllRoleTriggsOfRepo(
          { mechs, actor: by.actor },
          cli,
        );
        const picked = triggs.filter(
          (one) =>
            kinds.includes(one.kind) &&
            (role === null ||
              (one.role?.repo === role.repo && one.role.role === role.role)),
        );
        const bans = mechs.bans.filter(({ source }) =>
          kinds.some((kind) => source.startsWith(`${kind}://`)),
        );
        return {
          head: `🔭 ${call}`,
          nodes: [
            ...(kinds.includes('hook')
              ? [
                  hooks === 'none'
                    ? 'no hook is installed here · rhx init installs each'
                    : `hooks = as installed for ${by.actor ?? 'this repo'}`,
                ]
              : []),
            ...(picked.length === 0
              ? [`no ${kinds.join(', ')} runs a skill here`]
              : asRoleTriggNodes({ triggs: picked })),
            ...bans.flatMap(({ source, reason }) => [
              `${source} · forbidden in this repo, since ${reason}`,
            ]),
          ],
          data: { tree: tree.tree, actor: by.actor, triggs: picked, bans },
        };
      }),
    );
};
