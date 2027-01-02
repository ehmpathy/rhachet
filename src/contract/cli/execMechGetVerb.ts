import type { Command } from 'commander';
import { ConstraintError } from 'helpful-errors';

import { asMechSockLinkPlace } from '@src/access/daos/daoMechSockLink/asMechSockLinkPlace';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import { asSkillAddress } from '@src/domain.operations/mech/address/asSkillAddress';
import { asTriggOfAddress } from '@src/domain.operations/mech/address/asTriggOfAddress';
import {
  getAllMechsOfRepo,
  type MechsOfRepo,
} from '@src/domain.operations/mech/budget/getAllMechsOfRepo';
import { getOneMechReportSpan } from '@src/domain.operations/mech/report/getOneMechReportSpan';
import { genMechTreeOnDisk } from '@src/domain.operations/mech/tree/genMechTreeOnDisk';
import { genMechTreePlaces } from '@src/domain.operations/mech/tree/genMechTreePlaces';
import { asMechTriggsReadout } from '@src/domain.operations/mech/triggs/asMechTriggsReadout';
import { asMechCronTickLine } from '@src/domain.operations/mech/triggs/crons/asMechCronTickLine';
import { getOneMechCronSeen } from '@src/domain.operations/mech/triggs/crons/getOneMechCronSeen';
import { getAllMechTriggsSeen } from '@src/domain.operations/mech/triggs/getAllMechTriggsSeen';
import { getAllRoleTriggsOfRepo } from '@src/domain.operations/mech/triggs/getAllRoleTriggsOfRepo';
import { asMechSockAddress } from '@src/domain.operations/mech/triggs/socks/asMechSockAddress';
import { asMechSockEventsData } from '@src/domain.operations/mech/triggs/socks/asMechSockEventsData';
import { asMechSockEventsReadout } from '@src/domain.operations/mech/triggs/socks/asMechSockEventsReadout';
import { getAllMechSockEventsSeen } from '@src/domain.operations/mech/triggs/socks/getAllMechSockEventsSeen';
import { getOneMechSockCloneOfSerial } from '@src/domain.operations/mech/triggs/socks/getOneMechSockCloneOfSerial';
import { getAllMechUnitsInstalled } from '@src/domain.operations/mech/triggs/units/getAllMechUnitsInstalled';
import type { TreeNode } from '@src/utils/asTreeNodeLines';

import { asMechPickOfFlags } from './asMechPickOfFlags';
import { asMechSockEventStatusOfFlag } from './asMechSockEventStatusOfFlag';
import { asMechSockRecipientOfFlag } from './asMechSockRecipientOfFlag';
import type { ContextMechVerb } from './genContextMechVerb';
import type { MechSockEventFlags } from './setMechSockEventFlagsInto';
import { withMechVerb } from './withMechVerb';

/** how many events a list has where no one said. the help of `--limit` names it too */
const EVENTS_MOST = 20;

export interface MechGetFlags extends MechSockEventFlags {
  kind?: string;
  limit?: string;
  output?: string;
}

/**
 * .what = the answer to `rhx get <address>`: what runs there, how each went last, what stops it; of a schedule its
 *   ticks, and of a sock its events
 * .why = `rhx get sock://…` and `rhx roles triggs socks event get --from-sock …` are one verb, so one operation
 *   answers both
 *
 * .note = `--output echo` prints what a skill on it would read on stdin, and changes no event by that
 */
export const execMechGetVerb = async (input: {
  command: Command;
  raw: string;
  flags: MechGetFlags;
}): Promise<void> => {
  const { command, raw, flags } = input;
  const isEcho = flags.output === 'echo';
  await withMechVerb(
    {
      command,
      flags: { ...flags, output: isEcho ? undefined : flags.output },
    },
    async (context) => {
      const address = asAddressOfWord({ raw }, context.cli);
      const { tree, now, by, cli } = context;
      const trigg = asMechSockAddress({ address });
      if (trigg === null) assertNoSockFlags({ address, flags });
      const events =
        trigg && (await getAllEventsOfFlags({ trigg, flags }, context));
      const cron = getOneMechCronSeen({ address, now }, { tree });

      // what a skill reads, and naught else
      if (isEcho) {
        if (!events && !cron)
          throw new ConstraintError(
            '--output echo is for a cron:// or a sock:// address',
            { address, hint: 'use --output tree, or --output json' },
          );

        // a skill that is piped naught would look as if it had run on that event
        if (events?.seen.events.length === 0 && flags.exid !== undefined)
          throw new ConstraintError(`no event here is '${flags.exid}'`, {
            address,
            exid: flags.exid,
            hint: `see the latest ones: rhx get ${address}`,
          });
        const lines = events
          ? events.seen.events.flatMap(({ event }) => [event.line]).reverse()
          : cron
            ? [asMechCronTickLine({ tick: cron.ticks.last })]
            : [];
        for (const line of lines) console.log(line);
        return null;
      }

      const mechs = await getAllMechsOfRepo({}, cli);
      const { triggs, hooks } = await getAllRoleTriggsOfRepo(
        { mechs, actor: by.actor },
        cli,
      );
      const { since } = getOneMechReportSpan({ span: 'P7D', now });
      const seen = await getAllMechTriggsSeen(
        { address, triggs, since, now },
        { tree: genMechTreeOnDisk({ gitroot: tree.tree }) },
      );
      const ban = mechs.bans.find((one) => one.source === address) ?? null;
      const keeper = getOneKeeperOf({ address, mechs });
      return {
        head: [`🔭 get ${address}`, ...asPickTexts({ flags })].join(' '),
        nodes: [
          ...(keeper ? [`keeper = ${keeper.reason}`] : []),
          ...(ban ? [`forbidden in this repo, since ${ban.reason}`] : []),
          ...(address.startsWith('hook://') && hooks === 'none'
            ? ['no hook is installed here · rhx init installs each']
            : []),
          ...(cron?.texts ?? []),
          ...(events ? [events.socketText] : []),
          ...(seen.length > 0
            ? [
                {
                  text: asMechOfAddress({ address }) ? 'triggs' : 'runs',
                  below: asMechTriggsReadout({
                    address,
                    seen,
                    tree: tree.tree,
                    now,
                  }),
                },
              ]
            : ['naught here runs on it']),
          ...(events ? events.nodes : []),
        ],
        data: {
          address,
          tree: tree.tree,
          ban,
          keeper,
          triggs: seen,
          ...(cron ? { ticks: cron.ticks, timer: cron.timer } : {}),
          ...(events
            ? {
                socket: events.socket,
                events: asMechSockEventsData({
                  events: events.seen.events,
                  exid: flags.exid ?? null,
                }),
                recipients: events.seen.recipients,
              }
            : {}),
        },
      };
    },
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
      address: raw,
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

/** the flags that leave events out, as they were typed: with none of them said, a part would look like all */
const asPickTexts = (input: { flags: MechGetFlags }): string[] => {
  const { exid, kind, status, forClone } = input.flags;
  return Object.entries({
    '--exid': exid,
    '--kind': kind,
    '--status': status,
    '--for-clone': forClone,
  }).flatMap(([flag, value]) => {
    if (value === undefined) return [];
    const isPlain = /^[\w@:./-]+$/.test(value);
    return [`${flag} ${isPlain ? value : `'${value}'`}`];
  });
};

/** a flag that this address has no use for would look obeyed */
const assertNoSockFlags = (input: {
  address: string;
  flags: MechGetFlags;
}): void => {
  const { forTree, forClone, exid, kind, status, limit } = input.flags;
  const [[first, value] = []] = Object.entries({
    '--for-tree': forTree,
    '--for-clone': forClone,
    '--exid': exid,
    '--kind': kind,
    '--status': status,
    '--limit': limit,
  }).filter(([, given]) => given !== undefined);
  if (first)
    throw new ConstraintError(`${first} is for a sock:// address alone`, {
      address: input.address,
      flag: first,
      value,
      hint: `leave ${first} out`,
    });
};

/** the events of a sock that these flags ask for, and where that sock is */
const getAllEventsOfFlags = async (
  input: {
    trigg: `sock://${string}`;
    flags: MechGetFlags;
  },
  context: ContextMechVerb,
): Promise<{
  seen: Awaited<ReturnType<typeof getAllMechSockEventsSeen>>;
  socket: string | null;
  socketText: string;
  nodes: TreeNode[];
}> => {
  const { trigg, flags } = input;
  const { tree, now, cli } = context;
  const most = asCountOfLimit({ raw: flags.limit });
  const exid = flags.exid ?? null;
  const seen = await getAllMechSockEventsSeen(
    {
      trigg,
      recipient:
        flags.forClone === undefined
          ? null
          : asMechSockRecipientOfFlag({ trigg, flags }, cli),
      pick: {
        exid,
        kind: asKindOfFlag({ raw: flags.kind }),
        status: asMechSockEventStatusOfFlag({ raw: flags.status }),
      },
      most,
      now,
    },
    { places: genMechTreePlaces({ gitroot: tree.tree }) },
  );
  const isInstalled = getAllMechUnitsInstalled(tree).some(
    (unit) => unit.trigg === trigg,
  );
  const socket = isInstalled ? asMechSockLinkPlace({ trigg }) : null;
  return {
    seen,
    socket,
    socketText: socket
      ? `socket = ${socket}`
      : 'no socket of it is bound here · rhx init binds each that a role here declares',
    nodes: [
      {
        text: 'events',
        below: [
          ...asMechSockEventsReadout({
            ...seen,
            now,
            clones: getAllSerialsOfSeen({ seen }).flatMap((serial) => [
              getOneMechSockCloneOfSerial({
                repoPath: cli.gitroot,
                serial,
              }),
            ]),
          }),
          ...(seen.events.length === 0
            ? [exid === null ? 'none that fits' : `${exid} · absent`]
            : []),
          ...(exid === null && seen.events.length === most
            ? [`the latest ${most} are listed · --limit ${most * 5} lists more`]
            : []),
        ],
      },
    ],
  };
};

/** each clone that a recipient or an event is for, once */
const getAllSerialsOfSeen = (input: {
  seen: Awaited<ReturnType<typeof getAllMechSockEventsSeen>>;
}): string[] => {
  const { events, recipients } = input.seen;
  const serials = [
    ...recipients.flatMap(({ clone }) => (clone === null ? [] : [clone])),
    ...events.flatMap(({ event }) =>
      event.clone === null ? [] : [event.clone],
    ),
  ];
  return [...new Set(serials)];
};

const asKindOfFlag = (input: { raw: string | undefined }): string | null => {
  const { raw } = input;
  if (raw === undefined) return null;
  try {
    new RegExp(raw);
    return raw;
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    // .note = the words of the engine are left out, for node and bun word it each its own way
    throw new ConstraintError(`--kind takes a regex, and '${raw}' is none`, {
      kind: raw,
      hint: "write it as a sock's filter is, as --kind 'review|check'",
    });
  }
};

const asCountOfLimit = (input: { raw: string | undefined }): number => {
  const { raw } = input;
  if (raw === undefined) return EVENTS_MOST;
  if (/^[1-9]\d{0,5}$/.test(raw)) return Number(raw);
  throw new ConstraintError(`--limit takes a count, and "${raw}" is none`, {
    limit: raw,
    hint: `write a whole number, one at least, as --limit ${EVENTS_MOST}`,
  });
};
