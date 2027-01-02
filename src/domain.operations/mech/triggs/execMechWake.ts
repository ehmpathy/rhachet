import { ConstraintError } from 'helpful-errors';
import type { IsoTimeStamp } from 'iso-time';

import { ContextCli } from '@src/domain.objects/ContextCli';
import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import {
  MECH_SOCK_WORDS,
  type MechSockWord,
} from '@src/domain.objects/mech/MechSockWakeSent';
import { asTriggOfAddress } from '@src/domain.operations/mech/address/asTriggOfAddress';
import { genMechOverheadMeter } from '@src/domain.operations/mech/invocation/genMechOverheadMeter';
import {
  type MechLedgerCheck,
  setMechLedgerRecord,
} from '@src/domain.operations/mech/ledger/setMechLedgerRecord';
import { setMechLedgerWithinLimit } from '@src/domain.operations/mech/ledger/setMechLedgerWithinLimit';
import { genMechTreePlaces } from '@src/domain.operations/mech/tree/genMechTreePlaces';
import { withDiskRefusalAsNull } from '@src/infra/filesystem/withDiskRefusalAsNull';
import type { LineConn } from '@src/infra/socket/genLineConnOfStdin';

import { execMechCronWake } from './crons/execMechCronWake';
import { execMechSockPairOwed } from './socks/execMechSockPairOwed';
import { execMechSockWake } from './socks/execMechSockWake';
import {
  genMechSockStart,
  MECH_SOCK_FOR_TREE,
  MECH_SOCK_PAIR_EXITS,
} from './socks/genMechSockStart';

/**
 * .what = one wake: of a cron, by its timer; of a sock, by its sender; or of one pair of a sock, by the wake of that sock
 * .why = what a wake costs is ours, and no skill's. so each leaves one record of that as its last act, whichever
 *   way it ends (F353)
 *
 * .note = its exit is 0 whatever its skill's was: that is on record, and systemd has no say in it. a pair's
 *   alone says what came of it, to the wake that started it
 */
export const execMechWake = async (
  input: {
    trigg: string;
    trigg8: string | null;
    tree: string;

    /** of one pair: the clone it is for by its serial, or `tree`; and why. null for any other wake */
    pair: { for: string; sent: string } | null;
  },
  context: {
    getNow: () => IsoTimeStamp;

    /** whoever sent to the sock */
    genConn: () => LineConn;

    /** what rhachet has to say of it, for the journal */
    tell: (said: string) => void;
  },
): Promise<{ exit: number }> => {
  const { getNow, tell } = context;
  const wake = asWakeOrNull(input);
  if (!wake)
    throw new ConstraintError('it wakes for a cron or a sock', {
      trigg: input.trigg,
      hint: 'systemd calls it, by the unit that `rhx init` wrote',
    });
  const places = genMechTreePlaces({ gitroot: input.tree });
  const { tree } = places.tree;
  const getOverhead = genMechOverheadMeter();
  const checks: MechLedgerCheck[] = [];
  const cli = new ContextCli({ cwd: tree, gitroot: tree });
  const ofSock: ContextMechSock & Pick<typeof context, 'tell'> = {
    cli,
    places,
    getNow,
    tell,
  };
  try {
    if (wake.kind === 'cron') {
      const woke = await execMechCronWake(wake, { cli, places, getNow });
      checks.push(woke.check);
      if (woke.ran?.said) tell(woke.ran.said);
      return { exit: 0 };
    }
    if (wake.kind === 'pair')
      return {
        exit: MECH_SOCK_PAIR_EXITS[await execMechSockPairOwed(wake, ofSock)],
      };
    const woke = await execMechSockWake(wake, {
      ...ofSock,
      conn: context.genConn(),
      start: genMechSockStart(ofSock),
    });
    checks.push(...woke.checks);
    return { exit: 0 };
  } finally {
    const now = getNow();

    // a disk that won't take it costs that record alone: what a pair came to is its exit, and that stands
    const done = withDiskRefusalAsNull(() =>
      setMechLedgerRecord({
        record: {
          kind: 'upkeep',
          occurredAt: now,
          observedAt: now,
          tree,
          task: 'wake',
          overhead: getOverhead(),
        },
        now,
      }),
    );
    const isDue = [...checks, done?.check].includes('due');
    if (isDue && places.runtime !== null)
      await setMechLedgerWithinLimit(
        { now },
        { tree: { dir: places.runtime } },
      );
  }
};

const asWakeOrNull = (
  input: Parameters<typeof execMechWake>[0],
):
  | { kind: 'cron'; trigg8: string }
  | { kind: 'sock'; trigg: `sock://${string}` }
  | {
      kind: 'pair';
      recipient: { trigg: `sock://${string}`; clone: string | null };
      trigg8: string;
      word: MechSockWord;
    }
  | null => {
  const { trigg8, pair } = input;
  const { trigg: found } = asTriggOfAddress({ address: input.trigg });
  if (found?.kind === 'cron') return trigg8 ? { kind: 'cron', trigg8 } : null;
  if (found?.kind !== 'sock') return null;
  const trigg = `sock://${found.address.replace(/^sock:\/\//, '')}` as const;
  if (!pair) return { kind: 'sock', trigg };
  const word = MECH_SOCK_WORDS.find((one) => one === pair.sent);
  if (!trigg8 || !word) return null;
  const clone = pair.for === MECH_SOCK_FOR_TREE ? null : pair.for;
  return { kind: 'pair', recipient: { trigg, clone }, trigg8, word };
};
