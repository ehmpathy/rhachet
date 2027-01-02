import { MalfunctionError } from 'helpful-errors';
import type { IsoTimeStamp } from 'iso-time';

import { daoMechNotice } from '@src/access/daos/daoMechNotice';
import type { MechBudgetStrike } from '@src/domain.objects/mech/MechBudgetStrike';
import type {
  MechInvocationRecord,
  MechOverhead,
} from '@src/domain.objects/mech/MechInvocationRecord';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import { asMechKeeperOutsideText } from '@src/domain.operations/mech/keepers/asMechKeeperOutsideText';
import { asMechKeeperShutText } from '@src/domain.operations/mech/keepers/asMechKeeperShutText';
import { setMechKeeperOutsideNotice } from '@src/domain.operations/mech/keepers/setMechKeeperOutsideNotice';
import type { MechLedgerCheck } from '@src/domain.operations/mech/ledger/setMechLedgerRecord';
import { getAllMechQuarantineOrdersInReach } from '@src/domain.operations/mech/quarantine/getAllMechQuarantineOrdersInReach';
import { setMechStrikeRecorded } from '@src/domain.operations/mech/strike/setMechStrikeRecorded';
import type { MechTreeDir } from '@src/domain.operations/mech/tree/genMechTreeDir';
import { getOneRoleHomeRepo } from '@src/domain.operations/role/getOneRoleHomeRepo';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';

import { release } from 'node:os';
import { join } from 'node:path';
import { asMechBreachOfInvocation } from './asMechBreachOfInvocation';
import { asMechBreachText } from './asMechBreachText';
import { asMechInTheWayNodes } from './asMechInTheWayNodes';
import { asMechInvocationOfFile } from './asMechInvocationOfFile';
import { asMechKeysUnkeptText } from './asMechKeysUnkeptText';
import { asMechOutcomeText } from './asMechOutcomeText';
import { asMechOverheadSum } from './asMechOverheadSum';
import { getAllMechInvocationsInTheWay } from './getAllMechInvocationsInTheWay';

/**
 * .what = pay all that is owed of one invocation, by its file: its strike, the marker where that is the
 *   third, its line on the ledger; and what its caller is told
 * .why = the gate that ended it has a millisecond, and these need a lock and a disk. that gate's file has all
 *   it knew, so where it died, whoever is next can pay as well (`[i008]`)
 *
 * .note = twice is once: a strike goes by its record's name, and so does a reader of the ledger
 * .note = a write that the disk won't take is told and noted as lost, and never tried without end: the cancel
 *   itself has landed (`[i009]`). any other fault is thrown, and the file stays for the next try
 */
export const setMechInvocationSettled = async (
  input: { slug: string; now: IsoTimeStamp },
  context: { tree: MechTreeDir; getOverhead: () => MechOverhead },
): Promise<{
  text: string | null;
  check: MechLedgerCheck;

  /** the skill that this one quarantined; null where it did not. a keeper's box is to be shut then */
  quarantined: string | null;
}> => {
  const { slug, now } = input;
  const { tree, dir } = context.tree;
  const path = join(dir, 'invocations', slug);
  const file = getFileContentOrNull({ path });

  // a peer paid for it, and took its file away
  if (file === null) return { text: null, check: 'not-due', quarantined: null };
  const told = asMechInvocationOfFile({ text: file });
  if (!told?.record)
    throw new MalfunctionError('an invocation has no record to settle', {
      path,
      hint: 'its gate writes that line before it asks for this. read the file for how far it got',
    });
  const { record } = told;
  const { skill, trigg } = told;

  // an event of one clone's strikes for that clone alone; any other, for all
  const clone = trigg.startsWith('sock://') ? told.clone : null;

  // its strike, and its record. a breach of an event that is tried again strikes no one, but a process that was
  // left always does (F180, F193)
  const found = asMechBreachOfInvocation({ told });
  const isSpared = found?.breach.kind !== 'orphan' && told.strikes === 'no';
  const paid = await setMechStrikeRecorded(
    {
      skill,
      trigg,
      clone,
      strike:
        found && !isSpared
          ? asStrike({ ...found, record, left: told.left })
          : null,
      asRecord: (strike) => ({
        ...record,
        strike: found && strike?.kind === 'counted' ? found.breach : null,
        overhead: asMechOverheadSum({
          a: record.overhead,
          b: context.getOverhead(),
        }),
      }),
      now,
    },
    context,
  );

  const { outcome, report } = record;
  const home = getOneRoleHomeRepo({
    ref: { repo: asMechOfAddress({ address: skill })?.repo ?? '.this' },
    gitroot: tree,
  });
  const inTheWay = asMechInTheWayNodes({
    alive: getAllMechInvocationsInTheWay(
      { of: told, slug, outcome, now },
      { runtime: dir },
    ),
    now,
  });
  const text = found
    ? asMechBreachText({
        skill,
        trigg,
        call: told.invoke,
        home,
        told: { ...found, strike: paid.strike ?? { kind: 'spared' } },
        reach: { tree, clone },
        report,
        procs: told.procs,
        inTheWay,
      })
    : told.box === 'shut' && told.verdict?.cause === 'interrupted'
      ? asMechKeeperShutText({
          skill,
          trigg,
          marker:
            getAllMechQuarantineOrdersInReach(
              { skill, trigg, clone: told.clone },
              { tree, runtime: dir },
            )[0] ?? null,
        })
      : asMechOutcomeText({
          skill,
          trigg,
          call: told.invoke,
          outcome,
          report,
          home,
          inTheWay,
        });

  // what a keeper left where no box binds it is for the next stop too, till it is ended
  const outside = asMechKeeperOutsideText({
    skill,
    outside: Array.from(told.outside, ({ pid, brief }) => ({
      box: null,
      noun: 'process',
      name: brief,
      cure: `kill ${pid}`,
    })),
  });
  if (outside)
    setMechKeeperOutsideNotice({
      place: { tree, runtime: dir },
      skill,
      text: outside,
      occurredAt: now,
    });

  // a limit that this box did not keep. one in the fence of its invoker lacks naught: its writes count there
  const unkept = asMechKeysUnkeptText({
    skill,
    trigg,
    call: told.invoke,
    keys: told.unkept.flatMap(({ key, by }) => (by === 'box' ? [key] : [])),
    kernel: release(),
  });
  if (unkept)
    daoMechNotice.set({
      place: { tree, runtime: dir },
      notice: {
        kind: 'invocation-unwatched',
        occurredAt: now,
        skill,
        clone: told.clone,
        text: unkept,
      },
    });

  // the breach's own text tells its caller of a lost strike or marker, so only a lost record is added here
  return {
    text:
      [
        ...(text ? [text] : []),
        ...(outside ? [outside] : []),
        ...(unkept ? [unkept] : []),
        ...(paid.losses.ofRecord ? [paid.losses.ofRecord] : []),
      ].join('') || null,
    check: paid.check,
    quarantined:
      paid.strike?.kind === 'counted' && paid.strike.quarantine?.by === 'this'
        ? skill
        : null,
  };
};

const asStrike = (
  input: NonNullable<ReturnType<typeof asMechBreachOfInvocation>> & {
    record: MechInvocationRecord;
    left: string[];
  },
): MechBudgetStrike => {
  const { record } = input;
  const stamp = {
    occurredAt: record.occurredAt,
    by: record.invoker,
    record: record.slug,
  };
  return input.breach.kind === 'orphan'
    ? {
        ...stamp,
        ...input.breach,
        left: record.report?.cleanup.left ?? input.left,
      }
    : {
        ...stamp,
        ...input.breach,
        also: input.also,
        slowed: record.report?.slowed ?? null,
      };
};
