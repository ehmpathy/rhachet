import { toMillisecondsSinceEpoch } from 'iso-time';
import { z } from 'zod';

import { MECH_CACHE_DIR } from '@src/domain.objects/mech/MECH_CACHE_DIR';
import type { MechNotice } from '@src/domain.objects/mech/MechNotice';
import { asDiskRefusalOrNull } from '@src/infra/filesystem/asDiskRefusalOrNull';
import { asPathSegmentOfUri } from '@src/infra/filesystem/asPathSegmentOfUri';
import { delFileSync } from '@src/infra/filesystem/delFileSync';
import { getAllDirEntriesOrNone } from '@src/infra/filesystem/getAllDirEntriesOrNone';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { asFnv64Hex } from '@src/infra/hash/asFnv64Hex';
import { asJsonParsedOrNull } from '@src/infra/json/asJsonParsedOrNull';
import { setFileAtomic } from '@src/infra/setFileAtomic';
import { schemaOfIsoTimeStamp } from '@src/infra/time/schemaOfIsoTimeStamp';

import { join } from 'node:path';

/**
 * .what = where one worktree's notices are: in its cache, and in ram for what its disk would not take
 */
export interface MechNoticesPlace {
  tree: string;

  /** the worktree's runtime dir; null on a box with none */
  runtime: string | null;
}

export interface MechNoticeFound {
  path: string;
  notice: MechNotice;
}

const schemaOfAny = z.object({
  occurredAt: schemaOfIsoTimeStamp,
});
const schemaOfNotice = z.union([
  schemaOfAny.extend({ kind: z.literal('init-failed'), text: z.string() }),
  schemaOfAny.extend({
    kind: z.literal('invocation-unwatched'),
    skill: z.string(),
    clone: z.string().nullable(),
    text: z.string(),
  }),
  schemaOfAny.extend({
    kind: z.enum(['write-lost', 'keeper-ended', 'process-outside']),
    skill: z.string(),
    text: z.string(),
  }),
  schemaOfAny.extend({
    kind: z.literal('struck'),
    skill: z.string(),
    trigg: z.string(),
    invocations: z.array(z.string()).min(1),
    clones: z.array(z.string().nullable()).min(1),
  }),
]);

/**
 * .what = facts that no other file shows, one small file each
 * .why = two that have one fact to tell write one file, whole. so there is no list to lock, and never a
 *   second notice of one fact
 *
 * .note = a `struck` mark alone needs its skill's lock, since a new one takes over what the older had not told
 */
export const daoMechNotice = {
  get: {
    all: (input: { place: MechNoticesPlace }): MechNoticeFound[] =>
      getAllDirs(input).flatMap((dir) =>
        getAllDirEntriesOrNone({ dir }).flatMap((name) => {
          const path = join(dir, name);
          if (name.startsWith('.')) return [];
          const notice = schemaOfNotice.safeParse(
            asJsonParsedOrNull({
              content: getFileContentOrNull({ path }) ?? '',
            }),
          );
          return notice.success ? [{ path, notice: notice.data }] : [];
        }),
      ),
  },

  /**
   * .what = write one, in the cache, or in ram where that disk won't have it
   */
  set: (input: {
    place: MechNoticesPlace;
    notice: MechNotice;
  }): { path: string } => {
    const [first, second] = getAllDirs(input);
    const asWritten = (dir: string): { path: string } => {
      const path = join(dir, asNameOfNotice(input));
      const content = `${JSON.stringify(input.notice)}\n`;
      setFileAtomic({ path, content }, { mode: 0o600 });
      return { path };
    };
    try {
      return asWritten(first);
    } catch (error) {
      if (!second || asDiskRefusalOrNull({ error }) === null) throw error;
      return asWritten(second);
    }
  },
  del: (input: { path: string }): void => delFileSync(input),
};

const getAllDirs = (input: {
  place: MechNoticesPlace;
}): [string] | [string, string] => {
  const { tree, runtime } = input.place;
  const dir = join(tree, MECH_CACHE_DIR, 'notices');
  return runtime === null ? [dir] : [dir, join(runtime, 'notices')];
};

/**
 * .what = `<kind>.<what it is about>`, so one fact is one file
 *
 * .note = a `struck` mark ends in its newest invocation: a stop that takes away the one it told never takes
 *   one that landed meanwhile (F240)
 * .note = a `process-outside` one ends in its time, for the same reason: two calls of one keeper may end at once
 */
const asNameOfNotice = (input: { notice: MechNotice }): string => {
  const { notice } = input;
  if (notice.kind === 'init-failed') return `${notice.kind}.init`;
  if (notice.kind === 'invocation-unwatched')
    return `${notice.kind}.${asPathSegmentOfUri({ uri: `${notice.clone ?? '-'} ${notice.skill}` })}`;
  const about = `${notice.kind}.${asPathSegmentOfUri({ uri: notice.skill })}`;
  if (notice.kind === 'process-outside')
    return `${about}.${toMillisecondsSinceEpoch(notice.occurredAt)}`;
  if (notice.kind !== 'struck') return about;
  const trigg8 = asFnv64Hex({ text: notice.trigg }).slice(0, 8);
  return `${about}.${trigg8}.${notice.invocations.at(-1)}`;
};
