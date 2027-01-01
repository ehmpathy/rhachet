import type { IsoTimeStamp } from 'iso-time';

import { daoMechNotice } from '@src/access/daos/daoMechNotice';
import type { MechBreachOfBox } from '@src/domain.objects/mech/MechBreach';
import type { MechKeeperBox } from '@src/domain.objects/mech/MechKeeperBox';
import type { MechKeeperStopRecord } from '@src/domain.objects/mech/MechKeeperStopRecord';
import type { MechBoxCompiled } from '@src/domain.operations/mech/budget/asMechSlicesOfBudgetsText';
import { getOneActorOfClone } from '@src/domain.operations/mech/invocation/getOneActorOfClone';
import { asMechRecordText } from '@src/domain.operations/mech/ledger/asMechRecordText';
import { asMechRecordTree } from '@src/domain.operations/mech/ledger/asMechRecordTree';
import { setMechLedgerWithinLimit } from '@src/domain.operations/mech/ledger/setMechLedgerWithinLimit';
import { getOneMechBoxLook } from '@src/domain.operations/mech/report/getOneMechBoxLook';
import { setMechStrikeRecorded } from '@src/domain.operations/mech/strike/setMechStrikeRecorded';
import { asDiskRefusalOrNull } from '@src/infra/filesystem/asDiskRefusalOrNull';

import { join } from 'node:path';
import { asCloneOfReach } from './asCloneOfReach';
import type { MechKeeperBreach } from './asMechKeeperBreaches';
import { asMechKeeperEndedText } from './asMechKeeperEndedText';
import type { ContextMechKeeper } from './genContextMechKeeper';

/**
 * .what = one breach of a box, paid for: its strike on the trigg that filled the box, the marker where that is
 *   the third, and a `keeper-stop` record; or that record alone, with a notice, where it was no fault of its own
 * .why = whoever reads a breach is some later invocation, and is none of it. so it lands on who filled the box,
 *   under a name that is the same however often it is read (`[i008]`)
 *
 * .note = a disk that takes no strike, no marker, or no record is told of at the next stop, and undoes naught
 *   (`[i009]`)
 */
export const setMechKeeperBreachRecorded = async (
  input: {
    breach: MechKeeperBreach;
    filled: Pick<MechKeeperBox, 'skill' | 'trigg' | 'clone'>;
    box: Pick<MechBoxCompiled, 'node' | 'limits'>;
    now: IsoTimeStamp;
  },
  context: ContextMechKeeper,
): Promise<void> => {
  const { breach, filled, box, now } = input;
  const { skill, trigg, clone } = filled;
  const { tree, dir } = context.tree;

  // its strike, where it was a fault of its own; and its record
  const why =
    breach.kind === 'strike'
      ? { strike: asBreachOfBox({ breach, box }) }
      : { cause: breach.cause };
  const struck = why.strike ?? null;
  const asRecord = (): MechKeeperStopRecord => {
    const look = getOneMechBoxLook({ node: join(context.root, box.node) });
    const use = look?.box ?? null;
    return {
      kind: 'keeper-stop',
      slug: breach.slug,
      occurredAt: breach.occurredAt,
      observedAt: look?.observedAt ?? now,
      tree: asMechRecordTree(context.tree),
      invoked: {
        skill: asMechRecordText({ text: skill, of: 'skill' }),
        trigg: asTriggOfRecord({ trigg }),
      },
      box: use,

      // past its depth, all that is up is about to be ended
      freed:
        struck?.key === 'proc.depth' && use
          ? {
              iron: { ram: { size: use.iron.ram.size.now } },
              proc: { depth: use.proc.depth.now },
            }
          : null,
      overhead: context.getOverhead(),
      ...why,
    };
  };
  const { check } = await setMechStrikeRecorded(
    {
      skill,
      trigg,
      clone: asCloneOfReach(filled),
      strike: struck && {
        occurredAt: breach.occurredAt,
        by: { actor: getOneActorOfClone({ clone, tree }), clone },
        record: breach.slug,
        ...struck,
      },
      asRecord,
      now,
    },
    context,
  );

  // a strike has a note of its own. what struck no one is told by this alone
  if (breach.kind === 'spared')
    daoMechNotice.set({
      place: { tree, runtime: dir },
      notice: {
        kind: 'keeper-ended',
        occurredAt: now,
        skill,
        text: asMechKeeperEndedText({
          skill,
          cause: breach.cause,
          occurredAt: breach.occurredAt,
        }),
      },
    });

  // all of it is on record by now, so a disk that refuses this look loses naught: the next one that is due has it
  if (check === 'due')
    await setMechLedgerWithinLimit({ now }, context).catch((error: unknown) => {
      if (asDiskRefusalOrNull({ error }) === null) throw error;
    });
};

/** a box has the limits of its skill's own line, so where the file has none by now, that is where it was from */
const asBreachOfBox = (input: {
  breach: Extract<MechKeeperBreach, { kind: 'strike' }>;
  box: Pick<MechBoxCompiled, 'limits'>;
}): MechBreachOfBox => {
  const { limits } = input.box;
  const { breach } = input.breach;
  return breach.key === 'iron.ram.size'
    ? {
        kind: 'box',
        ...breach,
        limit: {
          value: breach.limit,
          from: limits['iron.ram.size']?.from ?? 'skill',
        },
      }
    : {
        kind: 'box',
        ...breach,
        limit: {
          value: breach.limit,
          from: limits['proc.depth']?.from ?? 'skill',
        },
      };
};

/** a trigg, as a record has one: cut where it is too long, and of a kind that there is */
const asTriggOfRecord = (input: {
  trigg: string;
}): MechKeeperStopRecord['invoked']['trigg'] => {
  const text = asMechRecordText({ text: input.trigg, of: 'trigg' });
  const [, kind, rest] = /^(hook|cron|sock):\/\/(.*)$/s.exec(text) ?? [];
  if (kind === 'hook') return `hook://${rest}`;
  if (kind === 'cron') return `cron://${rest}`;
  if (kind === 'sock') return `sock://${rest}`;
  return 'call';
};
