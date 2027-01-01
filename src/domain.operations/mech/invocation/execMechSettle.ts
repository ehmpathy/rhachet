import { MalfunctionError } from 'helpful-errors';
import { now as getNow } from 'iso-time';

import { setMechLedgerWithinLimit } from '@src/domain.operations/mech/ledger/setMechLedgerWithinLimit';
import { setMechQuarantineOrdersUnwritten } from '@src/domain.operations/mech/quarantine/setMechQuarantineOrdersUnwritten';
import type { MechTreeDir } from '@src/domain.operations/mech/tree/genMechTreeDir';
import type { genMechTreePlaces } from '@src/domain.operations/mech/tree/genMechTreePlaces';
import { getFileStatOrNull } from '@src/infra/filesystem/getFileStatOrNull';

import { join } from 'node:path';
import { asMechSettleJobs } from './asMechSettleJobs';
import { asMechSettlerSaid } from './asMechSettlerSaid';
import { genMechOverheadMeter } from './genMechOverheadMeter';
import { setMechInvocationSettled } from './setMechInvocationSettled';
import { setMechInvocationUnwatchedOver } from './setMechInvocationUnwatchedOver';

/**
 * .what = do each job that a gate gave a settler, and say to that gate what its caller is told
 * .why = a gate has a millisecond, and no lock and no yaml. what is rare is owed here, all at once (F306)
 *
 * .note = the words go out before the rest is done, and the slow part of the rest is handed back with them
 * .note = one job that fails keeps no other back. an invocation that wasn't settled is an exit 1, so that its
 *   gate keeps its file for the next try. any other is tried again by itself, so it is only named
 * .note = a line that can't be read is as a job that failed: an exit 1 for an invocation's, whose file is kept and
 *   tried again `settleTries` times at most. for any other the gate keeps none, and an exit 1 would have it settle
 *   a sound invocation beside it once more
 * .note = on a box with no runtime dir there is no gate either, so there it has only what ran unwatched to record
 */
export const execMechSettle = async (
  input: { text: string },
  context: {
    places: ReturnType<typeof genMechTreePlaces>;

    /** the caller's own words; asked once, and the last of them */
    tell: (text: string) => void;

    /** what went wrong here, for whoever runs it by hand */
    warn: (text: string) => void;
  },
): Promise<{ exit: 0 | 1 }> => {
  const { places } = context;
  const tree: MechTreeDir | null =
    places.runtime === null ? null : { ...places.tree, dir: places.runtime };
  const { jobs, unread, unknown } = asMechSettleJobs(input);
  const getOverhead = genMechOverheadMeter();
  const attempt = async (
    job: { of: string },
    work: () => Promise<void>,
  ): Promise<'done' | 'failed'> => {
    try {
      await work();
      return 'done';
    } catch (error) {
      const why = error instanceof Error ? error.message : String(error);
      context.warn(
        `💥 MalfunctionError: ${job.of} was not settled\n   └─ ${why}\n`,
      );
      return 'failed';
    }
  };
  for (const line of unknown)
    context.warn(`👉 a newer gate's job, passed over: ${line}\n`);
  for (const { line } of unread)
    context.warn(
      `💥 MalfunctionError: a job that can't be read was not settled\n   └─ ${line}\n`,
    );

  // what is owed of each invocation
  const said: string[] = [];
  const keepers = new Set(
    jobs.flatMap((job) => (job.kind === 'kills' ? [job.skill] : [])),
  );

  // .note = deliberate mutation: each job may add to what is said, to the boxes to read, and to these two
  let isDue = jobs.some((job) => job.kind === 'ledger');
  let exit: 0 | 1 = unread.some((one) => one.kind === 'invocation') ? 1 : 0;
  for (const job of jobs) {
    if (job.kind !== 'invocation') continue;
    const did = await attempt({ of: job.slug }, async () => {
      if (!tree)
        throw new MalfunctionError('no runtime dir here, so none of its file', {
          hint: 'a gate runs this one. it needs $XDG_RUNTIME_DIR',
        });
      const { text, check, quarantined } = await setMechInvocationSettled(
        { slug: job.slug, now: getNow() },
        { tree, getOverhead },
      );
      if (text) said.push(text);

      // what it keeps up, if it is a keeper, ends with it. that is asked once no lock of the skill is had
      if (quarantined) keepers.add(quarantined);
      isDue = isDue || check === 'due';
    });
    if (did === 'failed') exit = 1;
  }

  // a gate that gave one waits till this is over. so a shut, which may take seconds, and a look at the whole
  // ledger go back to it, for a settler that no one waits on
  const isWaitedOn = jobs.some((job) => job.kind === 'invocation');
  context.tell(
    asMechSettlerSaid({
      text: said.join(''),
      handed: {
        keepers: isWaitedOn ? [...keepers] : [],
        ledger: isWaitedOn && isDue ? 'due' : 'not-due',
      },
    }),
  );
  if (isWaitedOn) {
    keepers.clear();
    isDue = false;
  }

  // and what no caller waits on: a hook that no gate watched is over, and a stop tells of its notice
  for (const job of jobs) {
    if (job.kind !== 'unwatched') continue;
    await attempt({ of: job.skill }, async () => {
      const { check } = setMechInvocationUnwatchedOver(
        { ...job, now: getNow() },
        places,
      );
      isDue = isDue || check === 'due';
    });
  }
  if (!tree) return { exit };

  for (const skill of keepers)
    await attempt({ of: `the box of ${skill}` }, async () => {
      const { genContextMechKeeper } = await import(
        '@src/domain.operations/mech/keepers/genContextMechKeeper'
      );
      const { setMechKeeperStrikes } = await import(
        '@src/domain.operations/mech/keepers/setMechKeeperStrikes'
      );
      const keeper = genContextMechKeeper({ gitroot: tree.tree, getOverhead });
      if (!keeper) return;
      const settled = await setMechKeeperStrikes(
        { skill, now: getNow() },
        keeper,
      );
      for (const fault of settled?.faults ?? []) context.warn(`👉 ${fault}\n`);
      isDue = isDue || (settled?.breaches.length ?? 0) > 0;
    });
  if (isDue)
    await attempt({ of: 'the ledger' }, async () => {
      await setMechLedgerWithinLimit({ now: getNow() }, { tree });
    });
  if (getFileStatOrNull({ path: join(tree.dir, 'unwritten') }))
    await attempt({ of: 'a marker that waits for its disk' }, async () => {
      await setMechQuarantineOrdersUnwritten({}, { tree });
    });

  // a place is free, or an invocation is over: last, so that a wake finds all of it settled
  const widths = jobs.flatMap((job) =>
    job.kind === 'awake' ? job.widths : [],
  );
  if (widths.length > 0)
    await attempt({ of: 'an event that waits for a place' }, async () => {
      const { setMechSocksWantedAwake } = await import(
        '@src/domain.operations/mech/triggs/socks/setMechSocksWantedAwake'
      );
      await setMechSocksWantedAwake({ widths }, { tree });
    });
  return { exit };
};
