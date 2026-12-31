import type { IsoTimeStamp } from 'iso-time';

import { daoMechLedger } from '@src/access/daos/daoMechLedger';
import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import { asMechLockPath } from '@src/domain.operations/mech/invocation/asMechLockPath';
import type { MechTreeDir } from '@src/domain.operations/mech/invocation/genMechTreeDir';
import { withFileLockIfFree } from '@src/infra/lock/withFileLockIfFree';
import { asQuantCount } from '@src/infra/quant/asQuantCount';

import { dirname } from 'node:path';

const PART_MOST = asQuantCount({
  quant: MECH_BUILTIN_LIMITS.ledger.mechLedgerPartSize,
});
const LEDGER_MOST = asQuantCount({
  quant: MECH_BUILTIN_LIMITS.ledger.mechLedgerSize,
});

/**
 * .what = the box's ledger within its size: a full part closed, and the oldest ones dropped past the whole
 * .why = every skill of every worktree writes to it, so with no cap it would fill the disk (`[i014]`)
 *
 * .note = one at a time: a peer at it does the same work. it looks at the sizes once it has the lock, so two
 *   that found one part full close it once
 * .note = no append waits on it, and none is lost: one that had the file open writes on in the closed part
 * .note = a flood may pass the cap within one day, so today's closed parts go too, and never the open one. a
 *   strike and a marker are in files of their own, so none goes with them
 */
export const setMechLedgerWithinCap = async (
  input: { now: IsoTimeStamp },
  context: { tree: Pick<MechTreeDir, 'dir'> },
): Promise<{ closed: string[]; dropped: string[] }> => {
  const today = input.now.slice(0, 10);
  const lock = asMechLockPath({
    dir: dirname(context.tree.dir),
    of: { kind: 'ledger', name: '*' },
  });
  const work = await withFileLockIfFree({ path: lock }, async () => {
    const closed = daoMechLedger.parts.get
      .all()
      .filter((part) => part.n === null && part.bytes >= PART_MOST)
      .flatMap((part) => [part.day]);
    for (const day of closed) daoMechLedger.parts.close({ day });

    // the oldest go till the rest fits: a day that is over goes whole, and of today each closed part by itself
    // .note = deliberate mutation: whether the next one goes is by what is gone already
    const parts = daoMechLedger.parts.get.all();
    let bytes = parts.reduce((sum, part) => sum + part.bytes, 0);
    const dropped: string[] = [];
    for (const part of parts) {
      const isDayOver = part.day < today;
      const isDayBegun = isDayOver && dropped.includes(part.day);
      if (bytes <= LEDGER_MOST && !isDayBegun) break;
      if (!isDayOver && part.n === null) break;
      daoMechLedger.parts.del({ name: part.name });
      bytes -= part.bytes;
      dropped.push(part.day);
    }
    return { closed, dropped: [...new Set(dropped)] };
  });
  return work.lock === 'ours' ? work.output : { closed: [], dropped: [] };
};
