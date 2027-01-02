import type { Command } from 'commander';
import { ConstraintError, MalfunctionError } from 'helpful-errors';
import { now as getNow } from 'iso-time';

import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechSockRecipientRef } from '@src/domain.objects/mech/MechSockEventRecord';
import { getOneCloneByRef } from '@src/domain.operations/clone/getOneCloneByRef';
import { asMechName } from '@src/domain.operations/mech/address/asMechName';
import { getAllMechsOfRepo } from '@src/domain.operations/mech/budget/getAllMechsOfRepo';
import { setMechLedgerWithinLimit } from '@src/domain.operations/mech/ledger/setMechLedgerWithinLimit';
import { genMechTreePlaces } from '@src/domain.operations/mech/tree/genMechTreePlaces';
import { getOneMechTriggsView } from '@src/domain.operations/mech/triggs/getOneMechTriggsView';
import { asMechSockForCloneFlag } from '@src/domain.operations/mech/triggs/socks/asMechSockForCloneFlag';
import { asMechSockRefusedError } from '@src/domain.operations/mech/triggs/socks/asMechSockRefusedError';
import { asMechSockReplyLine } from '@src/domain.operations/mech/triggs/socks/asMechSockReplyLine';
import { getAllMechSockClones } from '@src/domain.operations/mech/triggs/socks/getAllMechSockClones';
import { getAllMechSockEventsSeen } from '@src/domain.operations/mech/triggs/socks/getAllMechSockEventsSeen';
import { getAllMechSockQuarantines } from '@src/domain.operations/mech/triggs/socks/getAllMechSockQuarantines';
import { getOneMechSockCloneOfSerial } from '@src/domain.operations/mech/triggs/socks/getOneMechSockCloneOfSerial';
import { setMechSockEvent } from '@src/domain.operations/mech/triggs/socks/setMechSockEvent';
import { setMechSockEventsAgain } from '@src/domain.operations/mech/triggs/socks/setMechSockEventsAgain';
import { setMechSocksAsked } from '@src/domain.operations/mech/triggs/socks/setMechSocksAsked';
import { getAllMechUnitsInstalled } from '@src/domain.operations/mech/triggs/units/getAllMechUnitsInstalled';
import { getAllOfStdin } from '@src/infra/stdin/getAllOfStdin';
import { asCountText } from '@src/utils/asCountText';

import { asMechSockEventsPickOfFlags } from './asMechSockEventsPickOfFlags';
import { asMechSockOfWord } from './asMechSockOfWord';
import { asMechSockRecipientOfFlag } from './asMechSockRecipientOfFlag';
import type { MechSockEventFlags } from './setMechSockEventFlagsInto';
import { withMechVerb } from './withMechVerb';

export interface MechSockSetFlags extends MechSockEventFlags {
  what?: string;
  again?: true;
}

/**
 * .what = the act of `rhx set sock://…`: one event sent, by `--what`; or what failed owed once more, by `--again`
 * .why = the short form and `rhx roles triggs socks event set --into-sock …` are one verb
 *
 * .note = of an event that is sent, stdout has the one-line reply alone, for a publisher's program. exit 0: it may
 *   forget that event. any other exit: it is to keep it
 */
export const execMechSockSetVerb = async (input: {
  command: Command;
  raw: string;
  flags: MechSockSetFlags;
}): Promise<void> => {
  const { command, raw, flags } = input;
  const { forTree, what, again } = flags;
  await withMechVerb({ command, flags: { forTree } }, async ({ cli }) => {
    const trigg = asMechSockOfWord({ raw });
    const recipient = asMechSockRecipientOfFlag({ trigg, flags }, cli);
    const places = genMechTreePlaces({ gitroot: cli.gitroot });
    const context = { cli, places, getNow };
    if (what === undefined && again)
      return setEventsAgain({ recipient, flags }, context);
    if (what === undefined || again)
      throw new ConstraintError(
        again
          ? '--what sends an event, and --again has an old one run once more'
          : 'what is to be sent?',
        {
          hint: 'use one of the two: --what @stdin, or --exid <exid> --again',
        },
      );
    if (flags.exid !== undefined || flags.status !== undefined)
      throw new ConstraintError('an event that is sent has its own exid', {
        ...(flags.exid === undefined ? {} : { exid: flags.exid }),
        ...(flags.status === undefined ? {} : { status: flags.status }),
        hint: 'put its exid in the event itself, as --help shows. --exid and --status are for --again',
      });
    await setOneEventSent({ recipient, what }, context);
    return null;
  });
};

const setOneEventSent = async (
  input: { recipient: MechSockRecipientRef; what: string },
  context: ContextMechSock,
): Promise<void> => {
  const { recipient, what } = input;
  const { trigg } = recipient;
  const { tree, runtime } = context.places;
  if (what === '@stdin' && process.stdin.isTTY)
    console.error('ℹ type the event, then ctrl-d · or pipe it in');
  const line = what === '@stdin' ? await getAllOfStdin() : what;
  const { reply, checks } = await setMechSockEvent(
    { recipient, line },
    { ...context, path: process.env.PATH ?? '' },
  );
  if (checks.includes('due') && runtime !== null)
    await setMechLedgerWithinLimit(
      { now: context.getNow() },
      { tree: { dir: runtime } },
    );
  if (reply === null)
    throw new MalfunctionError('this event is not known to be kept', {
      hint: 'send it again: one that was kept is known by its exid, and never runs twice',
      sock: trigg,
      waited: MECH_BUILTIN_LIMITS.socks.sockReplyWait,
    });
  console.log(asMechSockReplyLine({ reply }));
  if (reply.word === 'kept' && reply.skipped.length > 0) {
    const names = Array.from(reply.skipped, (address) =>
      asMechName({ address }),
    );
    console.error(
      `👉 kept, and not for ${names.join(', ')}, since ${names.length > 1 ? 'those are' : 'that is'} quarantined here · rhx get ${trigg} says why`,
    );
  }
  if (reply.word !== 'refused') return;
  throw asMechSockRefusedError({
    ...{ recipient, line, reply },
    clone:
      recipient.clone === null
        ? null
        : getOneMechSockCloneOfSerial({
            repoPath: context.cli.gitroot,
            serial: recipient.clone,
          }),
    tree: tree.tree,
    ...(CAUSES_OF_WHO.includes(reply.cause)
      ? await getWhoIsOnSock({ recipient }, context)
      : { takers: [], filters: [] }),
    quarantines: getAllMechSockQuarantines(
      { recipient, skills: reply.by },
      context,
    ),
  });
};

/** the causes whose fix is told by who is on the sock. no other pays for that look, a flood past the rate least */
const CAUSES_OF_WHO: string[] = ['no-recipient', 'no-sock', 'no-kind'];

/**
 * .what = the clones that could take an event that this recipient can't, and what the triggs on its sock want
 *
 * .note = none for a tree whose own role reads the sock: then its unit is what lacks, for each clone too
 */
const getWhoIsOnSock = async (
  input: { recipient: MechSockRecipientRef },
  context: Pick<ContextMechSock, 'cli'>,
): Promise<{ takers: string[]; filters: string[] }> => {
  const { trigg, clone } = input.recipient;
  const mechs = await getAllMechsOfRepo({}, context.cli);
  const view = await getOneMechTriggsView({ mechs }, context.cli);
  const on = getAllMechSockClones({ trigg, view }, context.cli);
  const clones = clone === null && on.tree === 'on' ? [] : on.clones;
  const filters = view.declared.flatMap((one) =>
    one.trigg === trigg && one.filter !== null ? [one.filter] : [],
  );
  return {
    takers: clones.flatMap(({ address }) => [address]),
    filters: [...new Set(filters)],
  };
};

/**
 * .what = each skill that gave up on an event, and why it can't have it once more
 * .why = an event that no one wants is cured by whoever brings that one back, so it is named
 */
const getAllWhoHad = async (
  input: { recipient: MechSockRecipientRef; exid: string },
  context: ContextMechSock,
): Promise<string[]> => {
  const { recipient, exid } = input;
  const { events } = await getAllMechSockEventsSeen(
    {
      ...{ trigg: recipient.trigg, recipient, most: 1 },
      pick: { exid, kind: null, status: null },
      now: context.getNow(),
    },
    context,
  );
  const trigg8s = getAllMechUnitsInstalled(context.places.tree).flatMap(
    ({ triggs }) => triggs.flatMap(({ trigg8 }) => [trigg8]),
  );
  return events
    .flatMap(({ triggs }) => triggs)
    .filter(({ at }) => at.status === 'failed')
    .flatMap(({ trigg8, skill }) => {
      const name = skill ?? 'a skill that no record names';
      const isHere = trigg8s.includes(trigg8);
      return [
        `${name} · ${isHere ? 'its filter wants other kinds' : 'its trigg is gone'}`,
      ];
    });
};

/** a bare init leaves socks out where one before was told to, so this names them */
const INSTALL = 'rhx init --mechs socks';

/**
 * .what = each event that is picked, owed once more; and its sock asked for a wake
 * .why = exit 0 says that an entry here will run each of them, so any that none will is an exit 2 (F459)
 */
const setEventsAgain = async (
  input: { recipient: MechSockRecipientRef; flags: MechSockSetFlags },
  context: ContextMechSock,
): ReturnType<Parameters<typeof withMechVerb>[1]> => {
  const { recipient, flags } = input;
  const { trigg, clone } = recipient;
  const pick = asMechSockEventsPickOfFlags({ flags });
  const { events, lack } = await setMechSockEventsAgain(
    { recipient, pick },
    context,
  );
  const delCall = [
    `rhx del ${trigg}`,
    pick.by === 'exid' ? `--exid ${pick.exid}` : `--status ${pick.status}`,
    ...asMechSockForCloneFlag({
      clone,
      found:
        clone === null
          ? null
          : getOneCloneByRef({
              repoPath: context.cli.gitroot,
              ref: { by: 'serial', serial: clone },
            }),
    }),
  ].join(' ');
  if (lack !== null)
    throw new ConstraintError('no one is left who could have it', {
      hint: `be told of it no more with: ${delCall}`,
      sock: trigg,
      clone,
    });

  // one that was named, and that can't have it, is a refusal
  const [first] = events;
  if (pick.by === 'exid' && first && first.word !== 'again') {
    const { exid } = pick;
    const [why, hint] = {
      absent: [
        `no event ${exid} is on this sock`,
        `see the ones there are: rhx get ${trigg}`,
      ],
      owed: [
        `${exid} is owed already, and runs by itself`,
        `see what it waits for: rhx get ${trigg} --exid ${exid}`,
      ],
      served: [
        `${exid} ran well, so there is naught to run once more`,
        `see it: rhx get ${trigg} --exid ${exid}`,
      ],
      'not-installed': [
        `the skill that would have ${exid} is not installed yet`,
        `install it first: ${INSTALL}`,
      ],
      unwanted: [
        `no skill here wants ${exid} any more`,
        `be told of it no more with: ${delCall}`,
      ],
    }[first.word];
    throw new ConstraintError(why ?? first.word, {
      hint,
      sock: trigg,
      exid,
      ...(first.word === 'unwanted'
        ? { 'had it': await getAllWhoHad({ recipient, exid }, context) }
        : {}),
    });
  }

  // an event that is owed is run by a wake alone, so the sock is asked for one
  const exidsOf = (...words: (typeof events)[number]['word'][]): string[] =>
    events.flatMap(({ exid, word }) => (words.includes(word) ? [exid] : []));
  const again = exidsOf('again');
  const { unheard } =
    again.length > 0
      ? await setMechSocksAsked({ triggs: [trigg] }, context)
      : { unheard: [] };
  const silence =
    unheard.length > 0
      ? [
          'no one answered at this sock, so it runs with the next event · rhx init binds it anew',
        ]
      : [];

  // of many, those that can run are owed by now, and any that can't is a refusal: an exit 0 says that each will run
  const soon = exidsOf('not-installed');
  const unwanted = exidsOf('unwanted');
  const left = soon.length + unwanted.length;
  if (left > 0)
    throw new ConstraintError(
      again.length > 0
        ? `${left} of ${events.length} events can't run here now, and the rest are owed once more`
        : `${asCountText({ count: left, of: 'event' })} can't run here now, so none is owed once more`,
      {
        hint: [
          ...(soon.length > 0
            ? [`install what would have them: ${INSTALL} ; then run this again`]
            : []),
          ...(unwanted.length > 0
            ? [
                `${soon.length > 0 ? 'and only then ' : ''}be told no more of what is left: ${delCall}`,
              ]
            : []),
        ].join(' ; '),
        sock: trigg,
        ...(soon.length > 0 ? { 'not installed yet': soon } : {}),
        ...(unwanted.length > 0 ? { 'no skill here wants': unwanted } : {}),
        ...(again.length > 0 ? { 'owed once more': again } : {}),
        ...(silence.length > 0 ? { note: silence.join() } : {}),
      },
    );
  return {
    head: `🔌 set ${trigg} --again`,
    nodes: [
      ...(events.length === 0 ? ['no event failed here'] : []),
      ...events.flatMap(({ exid, word }) => [
        `${exid} · ${word === 'again' ? 'owed once more, with all its tries' : `${word} already`}`,
      ]),
      ...silence,
    ],
    data: { events, unheard },
  };
};
