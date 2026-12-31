import type { IsoTimeStamp } from 'iso-time';

import { daoMechNotice } from '@src/access/daos/daoMechNotice';
import { asMechQuarantineDir } from '@src/access/daos/daoMechQuarantineOrder/asMechQuarantineDir';
import type { MechBreachOfBox } from '@src/domain.objects/mech/MechBreach';
import type { MechKeeperBox } from '@src/domain.objects/mech/MechKeeperBox';
import type { MechKeeperStopRecord } from '@src/domain.objects/mech/MechKeeperStopRecord';
import type { MechBoxCompiled } from '@src/domain.operations/mech/budget/asMechSlicesOfBudgetsText';
import { asMechLossText } from '@src/domain.operations/mech/invocation/asMechLossText';
import { getOneActorOfClone } from '@src/domain.operations/mech/invocation/getOneActorOfClone';
import { asMechRecordText } from '@src/domain.operations/mech/ledger/asMechRecordText';
import { asMechRecordTree } from '@src/domain.operations/mech/ledger/asMechRecordTree';
import { setMechLedgerRecord } from '@src/domain.operations/mech/ledger/setMechLedgerRecord';
import { setMechLedgerWithinCap } from '@src/domain.operations/mech/ledger/setMechLedgerWithinCap';
import { setMechQuarantineRecorded } from '@src/domain.operations/mech/ledger/setMechQuarantineRecorded';
import { getOneMechBoxUse } from '@src/domain.operations/mech/report/getOneMechBoxUse';
import {
  type MechStrikeSettled,
  setMechBudgetStrike,
} from '@src/domain.operations/mech/strike/setMechBudgetStrike';
import { asDiskRefusalOrNull } from '@src/infra/filesystem/asDiskRefusalOrNull';
import { getHomeDir } from '@src/infra/getHomeDir';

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
 * .note = a disk that takes no strike or no record is told of at the next stop, and undoes naught (`[i009]`)
 */
export const setMechKeeperBreachRecorded = async (
  input: {
    breach: MechKeeperBreach;
    filled: Pick<MechKeeperBox, 'skill' | 'trigg' | 'clone'>;
    box: Pick<MechBoxCompiled, 'node' | 'limits'>;
    now: IsoTimeStamp;
  },
  context: ContextMechKeeper,
): Promise<{ strike: MechStrikeSettled | null }> => {
  const { breach, filled, box, now } = input;
  const { skill, trigg, clone } = filled;
  const { tree, dir } = context.tree;
  const setNotice = (
    kind: 'write-lost' | 'keeper-ended',
    text: string,
  ): void => {
    daoMechNotice.set({
      place: { tree, runtime: dir },
      notice: { kind, occurredAt: now, skill, text },
    });
  };
  const setLoss = (
    what: 'strike' | 'record',
    at: string,
    error: unknown,
  ): void => {
    const cause = asDiskRefusalOrNull({ error });
    if (cause === null) throw error;
    setNotice('write-lost', asMechLossText({ skill, what, dir: at, cause }));
  };

  // the strike, and at the third the marker
  const struck: MechBreachOfBox | null =
    breach.kind === 'strike' ? asBreachOfBox({ breach, box }) : null;
  const strike = struck
    ? await setMechBudgetStrike(
        {
          skill,
          trigg,
          clone: asCloneOfReach(filled),
          now,
          strike: {
            occurredAt: breach.occurredAt,
            by: { actor: getOneActorOfClone({ clone, tree }), clone },
            record: breach.slug,
            ...struck,
          },
        },
        context,
      ).catch((error: unknown) => {
        const place = { kind: 'tree', tree } as const;
        setLoss('strike', asMechQuarantineDir({ place }), error);
        return null;
      })
    : null;

  // its record, and that of the quarantine
  const use = getOneMechBoxUse({ node: join(context.root, box.node) });
  const head = {
    kind: 'keeper-stop',
    slug: breach.slug,
    occurredAt: breach.occurredAt,
    observedAt: now,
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
  } as const;
  const record: MechKeeperStopRecord | null = struck
    ? { ...head, strike: struck }
    : breach.kind === 'spared'
      ? { ...head, cause: breach.cause }
      : null;
  try {
    if (record && setMechLedgerRecord({ now, record }).check === 'due')
      await setMechLedgerWithinCap({ now }, context);
  } catch (error) {
    setLoss('record', join(getHomeDir(), '.rhachet/ledger'), error);
  }
  if (strike?.kind === 'counted' && strike.quarantine?.by === 'this') {
    const { order } = strike.quarantine;
    await setMechQuarantineRecorded(
      { act: 'set', order, ...order.set, now },
      context,
    );
  }

  // a strike has a mark of its own. what struck no one is told by this alone
  if (breach.kind === 'spared')
    setNotice(
      'keeper-ended',
      asMechKeeperEndedText({
        skill,
        cause: breach.cause,
        occurredAt: breach.occurredAt,
      }),
    );
  return { strike };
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
