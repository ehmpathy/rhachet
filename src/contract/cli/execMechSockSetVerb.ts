import type { Command } from 'commander';
import { ConstraintError, MalfunctionError } from 'helpful-errors';
import { now as getNow } from 'iso-time';

import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechSockRecipientRef } from '@src/domain.objects/mech/MechSockEventRecord';
import { asMechName } from '@src/domain.operations/mech/address/asMechName';
import { getAllMechsOfRepo } from '@src/domain.operations/mech/budget/getAllMechsOfRepo';
import { genMechTreePlaces } from '@src/domain.operations/mech/invocation/genMechTreePlaces';
import { setMechLedgerWithinCap } from '@src/domain.operations/mech/ledger/setMechLedgerWithinCap';
import { getOneMechTriggsView } from '@src/domain.operations/mech/triggs/getOneMechTriggsView';
import { asMechSockRefusedError } from '@src/domain.operations/mech/triggs/socks/asMechSockRefusedError';
import { asMechSockReplyLine } from '@src/domain.operations/mech/triggs/socks/asMechSockReplyLine';
import { getAllMechSockClones } from '@src/domain.operations/mech/triggs/socks/getAllMechSockClones';
import { setMechSockEvent } from '@src/domain.operations/mech/triggs/socks/setMechSockEvent';
import { setMechSockEventsAgain } from '@src/domain.operations/mech/triggs/socks/setMechSockEventsAgain';
import { setMechSocksAsked } from '@src/domain.operations/mech/triggs/socks/setMechSocksAsked';
import { getAllOfStdin } from '@src/infra/stdin/getAllOfStdin';

import {
  asMechSockEventsPickOfFlags,
  asMechSockOfWord,
  asMechSockRecipientOfFlag,
  type MechSockEventFlags,
} from './asMechSockEventFlags';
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
        hint: 'leave --exid and --status out: they are for --again',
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
    await setMechLedgerWithinCap(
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
      `🌙 kept, and not for ${names.join(', ')}, since that is quarantined here · rhx get ${trigg} says why`,
    );
  }
  if (reply.word !== 'refused') return;
  throw asMechSockRefusedError({
    ...{ recipient, line, reply },
    tree: tree.tree,
    takers:
      reply.cause === 'no-recipient'
        ? await getAllTakers({ trigg }, context)
        : [],
  });
};

/** the clones that could take it */
const getAllTakers = async (
  input: Pick<MechSockRecipientRef, 'trigg'>,
  context: Pick<ContextMechSock, 'cli'>,
): Promise<string[]> => {
  const mechs = await getAllMechsOfRepo({}, context.cli);
  const view = await getOneMechTriggsView({ mechs }, context.cli);
  const { clones } = getAllMechSockClones({ ...input, view }, context.cli);
  return clones.flatMap(({ address }) => [address]);
};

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
    ...(clone === null ? [] : [`--for-clone @:${clone}`]),
  ].join(' ');
  if (lack !== null)
    throw new ConstraintError('no one is left who could have it', {
      hint: `be told of it no more with: ${delCall}`,
      sock: trigg,
      clone,
    });

  // one that was named, and that can't have it, is a refusal. of many, each says its word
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
        'install it first: rhx init',
      ],
      unwanted: [
        `no skill here wants ${exid} any more`,
        `be told of it no more with: ${delCall}`,
      ],
    }[first.word];
    throw new ConstraintError(why ?? first.word, { hint, sock: trigg });
  }

  // an event that is owed is run by a wake alone, so the sock is asked for one
  const isAnyOwed = events.some(({ word }) => word === 'again');
  const { unheard } = isAnyOwed
    ? await setMechSocksAsked({ triggs: [trigg] }, context)
    : { unheard: [] };
  return {
    head: `🔌 set ${trigg} --again`,
    nodes: [
      ...(events.length === 0 ? ['no event failed here'] : []),
      ...events.flatMap(({ exid, word }) => [
        `${exid} · ${word === 'again' ? 'owed once more, with all its tries' : `left as it is, ${word}`}`,
      ]),
      ...(unheard.length > 0
        ? [
            'no one answered at this sock, so it runs with the next event · rhx init binds it anew',
          ]
        : []),
    ],
    data: { events, unheard },
  };
};
