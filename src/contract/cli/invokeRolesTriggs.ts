import type { Command } from 'commander';
import type { IsoTimeStamp } from 'iso-time';

import { asMechSockLinkPlace } from '@src/access/daos/daoMechSockLink/asMechSockLinkPlace';
import type { ContextCli } from '@src/domain.objects/ContextCli';
import type { RoleTriggKind } from '@src/domain.objects/RoleTrigg';
import {
  getAllMechsOfRepo,
  type MechsOfRepo,
} from '@src/domain.operations/mech/budget/getAllMechsOfRepo';
import { asRoleTriggNodes } from '@src/domain.operations/mech/triggs/asRoleTriggNodes';
import { getOneMechCronSeen } from '@src/domain.operations/mech/triggs/crons/getOneMechCronSeen';
import {
  getAllRoleTriggsOfRepo,
  type RoleTriggFound,
} from '@src/domain.operations/mech/triggs/getAllRoleTriggsOfRepo';
import { getOneMechTriggsView } from '@src/domain.operations/mech/triggs/getOneMechTriggsView';
import { asMechSockAddress } from '@src/domain.operations/mech/triggs/socks/asMechSockAddress';
import { getAllMechSockClones } from '@src/domain.operations/mech/triggs/socks/getAllMechSockClones';
import { getAllMechUnitsInstalled } from '@src/domain.operations/mech/triggs/units/getAllMechUnitsInstalled';

import { asMechSockOfWord } from './asMechSockOfWord';
import { asRoleRefOfFlag } from './asRoleRefOfFlag';
import { setMechVerbInto } from './setMechVerbInto';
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
 * .what = adds `roles triggs get`, `get` for each of its kinds alone, and the verbs of a sock's events
 * .why = "what runs in this worktree on its own?"
 */
export const invokeRolesTriggs = (input: { command: Command }): void => {
  const command = input.command
    .command('triggs')
    .description('what runs a skill with no one there to call it');
  addGet({ command, call: 'roles triggs get', of: KINDS });
  for (const one of KINDS) {
    const ofKind = command
      .command(one.word)
      .description(`the skills that run ${one.about}`);
    addGet({
      command: ofKind,
      call: `roles triggs ${one.word} get`,
      of: [one],
    });
    if (one.kind === 'sock') addEventVerbs({ command: ofKind });
  }
};

/**
 * .what = `event get | set | del`: the long form of `rhx get | set | del sock://…`, flag for flag
 */
const addEventVerbs = (input: { command: Command }): void => {
  const event = input.command
    .command('event')
    .description('the events of a sock; rhx get | set | del sock://… is short');
  const verbs = [
    {
      word: 'get',
      flag: '--from-sock',
      about: 'the latest events of a sock',
      sample: '--limit 5',
    },
    {
      word: 'set',
      flag: '--into-sock',
      about: 'send an event to a sock',
      sample: '--what @stdin',
    },
    {
      word: 'del',
      flag: '--from-sock',
      about: 'be told no more of an event that failed',
      sample: '--exid gh:82c4',
    },
  ] as const;
  for (const { word, flag, about, sample } of verbs) {
    const command = event
      .command(word)
      .description(about)
      .requiredOption(`${flag} <address>`, 'required, as sock://github.events');
    setMechVerbInto[word]({
      command,
      asRaw: () => {
        const { fromSock, intoSock } = command.opts<{
          fromSock?: string;
          intoSock?: string;
        }>();
        return asMechSockOfWord({ raw: fromSock ?? intoSock ?? '' });
      },
    });
    command.addHelpText(
      'after',
      `\nexample\n  $ rhx roles triggs socks event ${word} ${flag} sock://github.events ${sample}\n`,
    );
  }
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
    .option('--for-tree <dir>', 'another worktree, by its dir')
    .option('--output <tree|json>', 'for a person, or for a machine', 'tree')
    .addHelpText('after', `\nexample\n  $ rhx ${call}\n`)
    .action(
      async (flags: { role?: string; forTree?: string; output?: string }) =>
        withMechVerb({ command, flags }, async ({ cli, tree, by, now }) => {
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
          const socks = await getAllSocksSeen(
            { triggs: picked, mechs },
            { cli, tree },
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
                ? [`no ${kinds.join(', no ')} runs a skill here`]
                : asRoleTriggNodes({
                    triggs: picked,
                    asNotes: (address) =>
                      getAllNotesOf({ address, socks, now }, { tree }),
                  })),
              ...bans.flatMap(({ source, reason }) => [
                `${source} · forbidden in this repo, since ${reason}`,
              ]),
            ],
            data: {
              tree: tree.tree,
              actor: by.actor,
              triggs: picked,
              bans,
              socks,
            },
          };
        }),
    );
};

/** one sock of a worktree: where it is bound, and who is on it */
interface SockSeen {
  trigg: string;

  /** its link, from the worktree on; null where no unit of it is installed */
  socket: string | null;
  on: ReturnType<typeof getAllMechSockClones>;
}

const getAllSocksSeen = async (
  input: { triggs: RoleTriggFound[]; mechs: MechsOfRepo },
  context: { cli: ContextCli; tree: { tree8: string } },
): Promise<SockSeen[]> => {
  const { cli, tree } = context;
  const socks = new Set(
    input.triggs.flatMap(({ trigg }) => {
      const sock = asMechSockAddress({ address: trigg });
      return sock ? [sock] : [];
    }),
  );
  if (socks.size === 0) return [];
  const view = await getOneMechTriggsView({ mechs: input.mechs }, cli);
  const units = getAllMechUnitsInstalled(tree);
  return [...socks].flatMap((trigg) => [
    {
      trigg,
      socket: units.some((unit) => unit.trigg === trigg)
        ? asMechSockLinkPlace({ trigg })
        : null,
      on: getAllMechSockClones({ trigg, view }, cli),
    },
  ]);
};

/** a schedule's ticks; a sock's one socket, and who is on it */
const getAllNotesOf = (
  input: { address: string; socks: SockSeen[]; now: IsoTimeStamp },
  context: { tree: { tree8: string } },
): string[] => {
  const { address, socks, now } = input;
  const cron = getOneMechCronSeen({ address, now }, context);
  if (cron) return [cron.texts.join(' · ')];
  const sock = socks.find(({ trigg }) => trigg === address);
  if (!sock) return [];
  const { tree, clones } = sock.on;
  const names = [
    ...(tree === 'on' ? ['the tree'] : []),
    ...clones.flatMap((clone) => [clone.address]),
  ];
  return [
    sock.socket
      ? `socket = ${sock.socket}`
      : 'its socket is not bound yet · rhx init binds it',
    ...(names.length > 0 ? [`on it = ${names.join(', ')}`] : []),
  ];
};
