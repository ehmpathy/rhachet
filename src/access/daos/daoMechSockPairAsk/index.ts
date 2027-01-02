import { asMechSockPairKey } from '@src/domain.objects/mech/asMechSockPairKey';
import type { MechSockPairRef } from '@src/domain.objects/mech/MechSockPairRef';
import { getAllDirEntriesOrNone } from '@src/infra/filesystem/getAllDirEntriesOrNone';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { asFnv64Hex } from '@src/infra/hash/asFnv64Hex';
import { setFileAtomic } from '@src/infra/setFileAtomic';

import { join } from 'node:path';

/**
 * .what = one word per pair, a new one each time someone asks about its events by an `--again` or a `del`
 * .why = that asker can't know which clones were told, and must not write their files. so it writes a word, and a
 *   stop that sees another one than it told under tells what failed once more (F268)
 */
export const daoMechSockPairAsk = {
  get: {
    /**
     * .what = each word there is now, for whoever then reads the events
     * .note = read first: an ask that lands in between is then seen by the next stop
     */
    all: (input: {
      runtime: string;
    }): { of: (ref: MechSockPairRef) => string | null } => {
      const dir = join(input.runtime, 'asked');
      const words = getAllDirEntriesOrNone({ dir }).flatMap((name) => {
        const word = getFileContentOrNull({ path: join(dir, name) })?.trim();
        return word ? [{ name, word }] : [];
      });
      return {
        of: (ref) =>
          words.find(({ name }) => name === asFileName(ref))?.word ?? null,
      };
    },
  },
  set: {
    /** `runtime` is the worktree's own dir in ram, so no word outlives the files of who was told */
    upsert: (
      input: MechSockPairRef & { runtime: string; word: string },
    ): void =>
      setFileAtomic(
        {
          path: join(input.runtime, 'asked', asFileName(input)),
          content: `${input.word}\n`,
        },
        { mode: 0o600 },
      ),
  },
};

const asFileName = (ref: MechSockPairRef): string =>
  asFnv64Hex({ text: asMechSockPairKey(ref) });
