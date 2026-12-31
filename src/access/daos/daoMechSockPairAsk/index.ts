import { getAllDirEntriesOrNone } from '@src/infra/filesystem/getAllDirEntriesOrNone';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { asFnv64Hex } from '@src/infra/hash/asFnv64Hex';
import { setFileAtomic } from '@src/infra/setFileAtomic';

import { join } from 'node:path';

/**
 * .what = a trigg of a sock, and whom its events are for
 */
export interface MechSockPairAskRef {
  trigg8: string;

  /** a clone by its whole serial; null for the tree */
  clone: string | null;
}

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
    }): { of: (ref: MechSockPairAskRef) => string | null } => {
      const dir = join(input.runtime, 'asked');
      const words = getAllDirEntriesOrNone({ dir }).flatMap((name) => {
        const word = getFileContentOrNull({ path: join(dir, name) })?.trim();
        return word ? [{ name, word }] : [];
      });
      return {
        of: (ref) =>
          words.find(({ name }) => name === asPairName(ref))?.word ?? null,
      };
    },
  },
  set: {
    /** `runtime` is the worktree's own dir in ram, so no word outlives the files of who was told */
    upsert: (
      input: MechSockPairAskRef & { runtime: string; word: string },
    ): void =>
      setFileAtomic(
        {
          path: join(input.runtime, 'asked', asPairName(input)),
          content: `${input.word}\n`,
        },
        { mode: 0o600 },
      ),
  },
};

const asPairName = (ref: MechSockPairAskRef): string =>
  asFnv64Hex({ text: `${ref.trigg8} ${ref.clone ?? 'tree'}` });
