import type { Command } from 'commander';

import type { RoleTriggKind } from '@src/domain.objects/RoleTrigg';
import { getAllMechsOfRepo } from '@src/domain.operations/mech/budget/getAllMechsOfRepo';
import { asRoleTriggNodes } from '@src/domain.operations/mech/triggs/asRoleTriggNodes';
import { getAllRoleTriggsOfRepo } from '@src/domain.operations/mech/triggs/getAllRoleTriggsOfRepo';

import { asRoleRefOfFlag } from './asRoleRefOfFlag';
import { withMechVerb } from './withMechVerb';

/** each kind, by the word it has on the cli */
const KINDS: { word: string; kind: RoleTriggKind; about: string }[] = [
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
  addGet({ command, word: null, about: 'every trigg here', kind: null });
  for (const { word, kind, about } of KINDS)
    addGet({
      command: command
        .command(word)
        .description(`the skills that run ${about}`),
      word,
      about: `each skill that runs ${about}`,
      kind,
    });
};

const addGet = (input: {
  command: Command;
  word: string | null;
  about: string;

  /** null for all of them */
  kind: RoleTriggKind | null;
}): void => {
  const { command, word, about, kind } = input;
  const call = ['roles triggs', ...(word ? [word] : []), 'get'].join(' ');
  command
    .command('get')
    .description(about)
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
        const { entries, hooks } = await getAllRoleTriggsOfRepo(
          { mechs, actor: by.actor },
          cli,
        );
        const picked = entries.filter(
          (one) =>
            (kind === null || one.kind === kind) &&
            (role === null ||
              (one.role?.repo === role.repo && one.role.role === role.role)),
        );
        const bans = mechs.bans.filter(
          ({ source }) => kind === null || source.startsWith(`${kind}://`),
        );
        return {
          head: `🔭 ${call}`,
          nodes: [
            ...(kind === null || kind === 'hook'
              ? [
                  hooks === 'none'
                    ? 'no hook is installed here · rhx init installs each'
                    : `hooks = as installed for ${by.actor ?? 'this repo'}`,
                ]
              : []),
            ...(picked.length === 0
              ? [`no ${kind ?? 'trigg'} runs a skill here`]
              : asRoleTriggNodes({ entries: picked })),
            ...bans.flatMap(({ source, reason }) => [
              `${source} · forbidden in this repo, since ${reason}`,
            ]),
          ],
          data: { tree: tree.tree, actor: by.actor, entries: picked, bans },
        };
      }),
    );
};
