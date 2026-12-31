import { ConstraintError } from 'helpful-errors';
import type { IsoTimeStamp } from 'iso-time';

import { ContextCli } from '@src/domain.objects/ContextCli';
import { asTriggOfAddress } from '@src/domain.operations/mech/address/asTriggOfAddress';
import { genMechOverheadMeter } from '@src/domain.operations/mech/invocation/genMechOverheadMeter';
import { genMechTreePlaces } from '@src/domain.operations/mech/invocation/genMechTreePlaces';
import {
  type MechLedgerCheck,
  setMechLedgerRecord,
} from '@src/domain.operations/mech/ledger/setMechLedgerRecord';
import { setMechLedgerWithinCap } from '@src/domain.operations/mech/ledger/setMechLedgerWithinCap';

import { execMechCronWake } from './crons/execMechCronWake';

/**
 * .what = one wake by systemd, of whichever kind → what rhachet has to say of it
 * .why = what a wake costs is ours, and no skill's. so each leaves one record of that as its last act, whichever
 *   way it ends (F353)
 */
export const execMechWake = async (
  input: { trigg: string; trigg8: string | null; tree: string },
  context: { getNow: () => IsoTimeStamp },
): Promise<{ said: string }> => {
  const { getNow } = context;
  const { trigg, lack } = asTriggOfAddress({ address: input.trigg });
  if (trigg?.kind !== 'cron' || input.trigg8 === null)
    throw new ConstraintError('it wakes for a cron that is installed', {
      trigg: input.trigg,
      ...(lack === null ? {} : { lack }),
      hint: 'systemd calls it, by the unit that `rhx init` wrote',
    });
  const places = genMechTreePlaces({ gitroot: input.tree });
  const { tree } = places.tree;
  const getOverhead = genMechOverheadMeter();
  const checks: MechLedgerCheck[] = [];
  try {
    const woke = await execMechCronWake(
      { trigg8: input.trigg8 },
      { cli: new ContextCli({ cwd: tree, gitroot: tree }), places, getNow },
    );
    checks.push(woke.check);
    return { said: woke.ran?.said ?? '' };
  } finally {
    const now = getNow();
    const { check } = setMechLedgerRecord({
      record: {
        kind: 'upkeep',
        occurredAt: now,
        observedAt: now,
        tree,
        task: 'wake',
        overhead: getOverhead(),
      },
      now,
    });
    const isDue = [...checks, check].includes('due');
    if (isDue && places.runtime !== null)
      await setMechLedgerWithinCap({ now }, { tree: { dir: places.runtime } });
  }
};
