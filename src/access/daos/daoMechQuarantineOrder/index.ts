import { isIsoTimeStampRange } from 'iso-time';
import { z } from 'zod';

import { schemaOfMechStamp } from '@src/access/daos/daoMechBudgetStrikes/isMechBudgetStrike';
import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type {
  MechQuarantineOrder,
  MechQuarantineReach,
} from '@src/domain.objects/mech/MechQuarantineOrder';
import { MechQuarantineSnooze } from '@src/domain.objects/mech/MechQuarantineSnooze';
import type { MechStamp } from '@src/domain.objects/mech/MechStamp';
import { delFileSync } from '@src/infra/filesystem/delFileSync';
import { getAllDirEntriesOrNone } from '@src/infra/filesystem/getAllDirEntriesOrNone';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { getFileStatOrNull } from '@src/infra/filesystem/getFileStatOrNull';
import { isErrnoEexist } from '@src/infra/filesystem/isErrnoEexist';
import { isErrnoEnoent } from '@src/infra/filesystem/isErrnoEnoent';
import { asJsonParsedOrNull } from '@src/infra/json/asJsonParsedOrNull';
import { asQuantCount } from '@src/infra/quant/asQuantCount';
import { setFileAtomic } from '@src/infra/setFileAtomic';

import {
  appendFileSync,
  mkdirSync,
  readlinkSync,
  statSync,
  symlinkSync,
} from 'node:fs';
import { join } from 'node:path';
import {
  asMechQuarantineDir,
  type MechQuarantinePlace,
} from './asMechQuarantineDir';
import { asMechQuarantineOrderOfText } from './asMechQuarantineOrderOfText';
import { asMechQuarantineOrderPath } from './asMechQuarantineOrderPath';
import { asMechQuarantineReachOfPath } from './asMechQuarantineReachOfPath';

/**
 * .what = whose files: a place, and whom the quarantine reaches there
 */
export interface MechQuarantineOf {
  place: MechQuarantinePlace;
  reach: Omit<MechQuarantineReach, 'tree'>;
}

/**
 * .what = a marker that is there
 */
export interface MechQuarantineMarker {
  path: string;
  place: MechQuarantinePlace;

  /** whom it reaches, by its path, else by its text; null where neither can tell */
  reach: Omit<MechQuarantineReach, 'tree'> | null;

  /** what it says; null where it can't be read, and it refuses all the same */
  order: MechQuarantineOrder | null;
}

const LINKS = 'trees';
const REFUSED_MOST = asQuantCount({
  quant: MECH_BUILTIN_LIMITS.quarantine.refusedCountSize,
});

const schemaOfSnooze = z.object({
  range: z.custom<MechQuarantineSnooze['range']>((value) =>
    isIsoTimeStampRange(value),
  ),
  by: schemaOfMechStamp.shape.by,
  reason: z.string(),
});

/**
 * .what = the files of a quarantine: its marker, its last lift, its count of refused calls, its snooze
 *
 * .note = it takes no lock: whoever changes one has that skill's. a snooze alone needs none, since the last
 *   one written counts
 * .note = every read of a marker says that it is there, whatever its bytes are (`[i009]`)
 */
export const daoMechQuarantineOrder = {
  get: {
    one: (input: MechQuarantineOf): MechQuarantineMarker | null => {
      const path = asMechQuarantineOrderPath({ ...input, file: 'json' });
      const text = getTextOfMarkerOrNull({ path });
      if (text === null) return null;
      return { path, ...input, order: asMechQuarantineOrderOfText({ text }) };
    },

    /**
     * .what = each marker in one place, by its path
     */
    all: (input: { place: MechQuarantinePlace }): MechQuarantineMarker[] => {
      const root = asMechQuarantineDir(input);
      return getAllMarkerPathsBelow({ root }).flatMap((below) => {
        const path = join(root, below);
        const text = getTextOfMarkerOrNull({ path });
        if (text === null) return [];
        const order = asMechQuarantineOrderOfText({ text });
        const reach = asMechQuarantineReachOfPath({ path: below });
        return [{ path, place: input.place, reach: reach ?? order, order }];
      });
    },
  },
  set: (
    input: MechQuarantineOf & { order: MechQuarantineOrder },
  ): { path: string } => {
    const path = asMechQuarantineOrderPath({ ...input, file: 'json' });
    setFileAtomic(
      { path, content: `${JSON.stringify(input.order)}\n` },
      { mode: 0o600 },
    );
    return { path };
  },

  /** its marker, and the count that went with it */
  del: (input: MechQuarantineOf): void => {
    delFileSync({
      path: asMechQuarantineOrderPath({ ...input, file: 'json' }),
    });
    delFileSync({
      path: asMechQuarantineOrderPath({ ...input, file: 'refused' }),
    });
  },

  /**
   * .what = how many calls a marker turned away: its file's size, so no count is ever read, added to, and lost
   */
  refused: {
    get: (input: MechQuarantineOf): { count: number; past: 'most' | null } => {
      const path = asMechQuarantineOrderPath({ ...input, file: 'refused' });
      const size = getFileStatOrNull({ path })?.size ?? 0;
      return {
        count: Math.min(size, REFUSED_MOST),
        past: size > REFUSED_MOST ? 'most' : null,
      };
    },
    append: (input: MechQuarantineOf): void => {
      if (daoMechQuarantineOrder.refused.get(input).past) return;
      const path = asMechQuarantineOrderPath({ ...input, file: 'refused' });
      appendFileSync(path, '.', { mode: 0o600 });
    },
  },

  /**
   * .what = the last lift, so that no strike from before it ever counts again
   */
  lifted: {
    get: (input: MechQuarantineOf): MechStamp | null => {
      const path = asMechQuarantineOrderPath({ ...input, file: 'lifted' });
      const text = getFileContentOrNull({ path });
      const read = schemaOfMechStamp.safeParse(
        asJsonParsedOrNull({ content: text ?? '' }),
      );
      return read.success ? read.data : null;
    },
    set: (input: MechQuarantineOf & { lifted: MechStamp }): void =>
      setFileAtomic(
        {
          path: asMechQuarantineOrderPath({ ...input, file: 'lifted' }),
          content: `${JSON.stringify(input.lifted)}\n`,
        },
        { mode: 0o600 },
      ),
  },

  /**
   * .what = one worktree's snooze, of its own quarantine or of the grove's
   */
  snooze: {
    get: (input: MechSnoozeOf): MechQuarantineSnooze | null => {
      const text = getFileContentOrNull({ path: asSnoozePath(input) });
      const read = schemaOfSnooze.safeParse(
        asJsonParsedOrNull({ content: text ?? '' }),
      );
      return read.success ? new MechQuarantineSnooze(read.data) : null;
    },
    set: (input: MechSnoozeOf & { snooze: MechQuarantineSnooze }): void =>
      setFileAtomic(
        {
          path: asSnoozePath(input),
          content: `${JSON.stringify(input.snooze)}\n`,
        },
        { mode: 0o600 },
      ),
    del: (input: MechSnoozeOf): void =>
      delFileSync({ path: asSnoozePath(input) }),
  },

  /**
   * .what = a link to each worktree that had a quarantine, so that one look finds them all (F349)
   */
  trees: {
    /** each that is there still, in order of their paths, with what is linked to naught taken away */
    all: (): string[] => {
      const dir = join(
        asMechQuarantineDir({ place: { kind: 'grove' } }),
        LINKS,
      );
      return getAllDirEntriesOrNone({ dir })
        .flatMap((tree8) => {
          const link = join(dir, tree8);
          const tree = getLinkTargetOrNull({ link });
          if (tree !== null && isDir({ path: tree })) return [tree];
          delFileSync({ path: link });
          return [];
        })
        .sort();
    },
    set: (input: { tree: string; tree8: string }): void => {
      const dir = join(
        asMechQuarantineDir({ place: { kind: 'grove' } }),
        LINKS,
      );
      mkdirSync(dir, { recursive: true, mode: 0o700 });
      try {
        symlinkSync(input.tree, join(dir, input.tree8));
      } catch (error) {
        // it was there: its name is a hash of the very path it leads to
        if (!isErrnoEexist(error)) throw error;
      }
    },
  },
};

interface MechSnoozeOf {
  tree: string;

  /** whose marker it quiets */
  of: 'tree' | 'grove';
  reach: Omit<MechQuarantineReach, 'tree'>;
}

const asSnoozePath = (input: MechSnoozeOf): string =>
  asMechQuarantineOrderPath({
    place: { kind: 'tree', tree: input.tree },
    reach: input.reach,
    file: input.of === 'grove' ? 'snoozed.grove' : 'snoozed',
  });

/**
 * .what = the text of a marker; empty where it is there and can't be read, and null where it isn't there
 */
const getTextOfMarkerOrNull = (input: { path: string }): string | null => {
  try {
    return getFileContentOrNull(input);
  } catch {
    // a dir in its place, or one that no one may read: the gate finds it there, so it binds
    return getFileStatOrNull(input) === null ? null : '';
  }
};

/** the layout has five dirs above a marker, each named `<part>=<segment>` */
const getAllMarkerPathsBelow = (input: { root: string }): string[] => {
  let dirs = [''];
  for (const parts of [['repo'], ['role'], ['skill', 'shell'], ['trigg']])
    dirs = dirs.flatMap((dir) =>
      getAllNamesIn({ dir: join(input.root, dir) }).flatMap((name) =>
        parts.some((part) => name.startsWith(`${part}=`))
          ? [join(dir, name)]
          : [],
      ),
    );
  return dirs.flatMap((dir) =>
    getAllNamesIn({ dir: join(input.root, dir) }).flatMap((name) =>
      name.startsWith('clone=') && name.endsWith('.json')
        ? [join(dir, name)]
        : [],
    ),
  );
};

/** what is no dir has no names */
const getAllNamesIn = (input: { dir: string }): string[] =>
  isDir({ path: input.dir }) ? getAllDirEntriesOrNone(input) : [];

const isDir = (input: { path: string }): boolean =>
  statSync(input.path, { throwIfNoEntry: false })?.isDirectory() ?? false;

const getLinkTargetOrNull = (input: { link: string }): string | null => {
  try {
    return readlinkSync(input.link);
  } catch (error) {
    if (isErrnoEnoent(error)) return null;
    throw error;
  }
};
