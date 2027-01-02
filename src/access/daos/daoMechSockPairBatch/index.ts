import { asMechSockPairKey } from '@src/domain.objects/mech/asMechSockPairKey';
import type { MechSockPairRef } from '@src/domain.objects/mech/MechSockPairRef';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { asFnv64Hex } from '@src/infra/hash/asFnv64Hex';
import { setFileAtomic } from '@src/infra/setFileAtomic';

import { join } from 'node:path';

/**
 * .what = the events that the last invocation of a pair was given, by exid
 * .why = an event is `kept` till the invocation that has it is over. so of two that are `kept`, its record alone
 *   can't say which one waits, and which is at work
 *
 * .note = true of whichever invocation of that pair is alive, since a pair has one at a time. once none is, it
 *   says naught
 */
export const daoMechSockPairBatch = {
  get: {
    /** the exids; none where no invocation of that pair was ever given any */
    one: (input: MechSockPairRef & { runtime: string }): string[] =>
      getFileContentOrNull({ path: asPath(input) })
        ?.split('\n')
        .flatMap((line) => (line === '' ? [] : [String(JSON.parse(line))])) ??
      [],
  },
  set: {
    /** `runtime` is the worktree's own dir in ram: a boot ends each invocation, and takes these with it */
    upsert: (
      input: MechSockPairRef & { runtime: string; exids: string[] },
    ): void =>
      setFileAtomic(
        {
          path: asPath(input),

          // as json has it, since an exid is its sender's own text, and may have a line break in it
          content: input.exids
            .flatMap((exid) => [`${JSON.stringify(exid)}\n`])
            .join(''),
        },
        { mode: 0o600 },
      ),
  },
};

const asPath = (input: MechSockPairRef & { runtime: string }): string =>
  join(
    input.runtime,
    'batches',
    asFnv64Hex({ text: asMechSockPairKey(input) }),
  );
