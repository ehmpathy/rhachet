import { MalfunctionError } from 'helpful-errors';
import {
  type IsoDuration,
  type IsoTimeStamp,
  toMilliseconds,
  toMillisecondsSinceEpoch,
} from 'iso-time';

import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechLedgerRecord } from '@src/domain.objects/mech/MechLedgerRecord';
import type { MechScope } from '@src/domain.objects/mech/MechScope';
import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';
import { delFileSync } from '@src/infra/filesystem/delFileSync';
import { getAllDirEntriesOrNone } from '@src/infra/filesystem/getAllDirEntriesOrNone';
import { getFileStatOrNull } from '@src/infra/filesystem/getFileStatOrNull';
import { getHomeDir } from '@src/infra/getHomeDir';
import { asQuantCount } from '@src/infra/quant/asQuantCount';

import {
  closeSync,
  createReadStream,
  fstatSync,
  mkdirSync,
  openSync,
  readSync,
  renameSync,
  writeSync,
} from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { asMechLedgerRecordOfLine } from './asMechLedgerRecordOfLine';
import { isMechRecordInScope } from './isMechRecordInScope';

/**
 * .what = one file of the ledger: the one that a day's lines go to, or a part of that day that is closed
 */
export interface MechLedgerPart {
  name: string;

  /** `2026-12-31`, in utc: the day its lines were written */
  day: string;

  /** which part of the day it is; null for the one that is open */
  n: number | null;
  bytes: number;
}

const PART = /^(\d{4}-\d\d-\d\d)(?:\.(\d+))?\.jsonl$/;
const RECORD_MOST = asQuantCount({
  quant: MECH_BUILTIN_LIMITS.ledger.recordSize,
});

/**
 * .what = the one ledger of this box: a line of json per record, in a file per day
 * .why = a budget is set by what was used, in this worktree or in any
 *
 * .note = the gate appends to it too, with no lock on either side: one write of one line at its end, small
 *   enough that the kernel never splits it (`[a007]`)
 * .note = it takes no lock: whoever closes a part, or drops one, has the box's
 */
export const daoMechLedger = {
  /**
   * .what = one line more, in the file of the day; and its size before and after
   */
  append: (input: {
    record: MechLedgerRecord;
    now: IsoTimeStamp;
  }): { bytes: { before: number; after: number } } => {
    const line = Buffer.from(`${JSON.stringify(input.record)}\n`, 'utf8');
    if (line.length > RECORD_MOST)
      throw new MalfunctionError(
        'a record is too long to land whole beside a peer',
        { kind: input.record.kind, bytes: line.length, most: RECORD_MOST },
      );
    const dir = asDir();
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    const path = join(dir, `${asDayOf({ at: input.now })}.jsonl`);
    const file = openSync(path, 'a', 0o600);
    try {
      // one that was cut short met a full disk, and to write the rest says so: the kernel's own ENOSPC
      let written = writeSync(file, line);
      while (written < line.length)
        written += writeSync(file, line.subarray(written));
      const after = fstatSync(file).size;
      return { bytes: { before: after - line.length, after } };
    } finally {
      closeSync(file);
    }
  },

  /**
   * .what = each record of a span, the oldest file first, handed over one at a time
   * .why = a ledger may be a GiB, so no reader has all of it in ram
   *
   * .note = an invocation that is on record twice, as where its settler died in between, is handed over once
   * .note = a line that a crash cut short, or of a kind we don't know, is passed over
   */
  get: {
    all: async (
      input: {
        since: IsoTimeStamp;
        until: IsoTimeStamp;

        scope: MechScope;

        /** `own-or-sums` has those of a peer worktree too that filled a sum of this one (F314) */
        reach?: 'own' | 'own-or-sums';
      },
      onRecord: (record: MechLedgerRecord) => void,
    ): Promise<void> => {
      const { scope, reach = 'own' } = input;
      const needles =
        scope.kind === 'tree'
          ? [
              ...[scope.tree, scope.tree8].flatMap((name) => [
                `"tree":${JSON.stringify(name)}`,
              ]),
              ...(reach === 'own-or-sums'
                ? [`"tree8":${JSON.stringify(scope.tree8)}`]
                : []),
            ]
          : null;
      const isWanted = (record: MechLedgerRecord): boolean =>
        isMechRecordInScope({ record, scope }) ||
        (scope.kind === 'tree' &&
          reach === 'own-or-sums' &&
          record.kind === 'invocation' &&
          record.report?.around.sums?.tree8 === scope.tree8);
      const told = new Set<string>();

      // by the moment, never by the letters: a stamp of a whole second may have no `.000`
      const sinceMs = toMillisecondsSinceEpoch(input.since);
      const untilMs = toMillisecondsSinceEpoch(input.until);

      // a record may be written on a later day than it is of, never on an earlier one
      const since = asDayOf({ at: input.since });
      for (const part of daoMechLedger.parts.get.all()) {
        if (part.day < since) continue;
        const lines = createInterface({
          input: createReadStream(join(asDir(), part.name), 'utf8'),
          crlfDelay: Number.POSITIVE_INFINITY,
        });
        for await (const line of lines) {
          // whose worktree it is of can be told before it is parsed, which is the slow part
          if (needles && !needles.some((needle) => line.includes(needle)))
            continue;
          const record = asMechLedgerRecordOfLine({ line });
          if (!record) continue;
          const at = toMillisecondsSinceEpoch(record.occurredAt);
          if (at < sinceMs || at >= untilMs) continue;
          if (!isWanted(record)) continue;
          if ('slug' in record) {
            if (told.has(record.slug)) continue;
            told.add(record.slug);
          }
          onRecord(record);
        }
      }
    },

    /**
     * .what = the record of one invocation, by its name, wherever on this box and whenever it was; or null
     *
     * .note = the newest file first, since who asks was most often told that name a moment ago
     */
    one: async (input: { slug: string }): Promise<MechLedgerRecord | null> => {
      const needle = `"slug":${JSON.stringify(input.slug)}`;
      for (const part of daoMechLedger.parts.get.all().reverse()) {
        const stream = createReadStream(join(asDir(), part.name), 'utf8');
        const lines = createInterface({
          input: stream,
          crlfDelay: Number.POSITIVE_INFINITY,
        });
        try {
          for await (const line of lines) {
            if (!line.includes(needle)) continue;
            const record = asMechLedgerRecordOfLine({ line });
            if (record && 'slug' in record && record.slug === input.slug)
              return record;
          }
        } finally {
          stream.destroy();
        }
      }
      return null;
    },
  },

  /**
   * .what = each record that is written from now on, till whoever asked has had enough
   * .why = a person watches a change of theirs land
   *
   * .note = it looks at a file's size now and then, and has no watch of the os: a person has 128 of those on a
   *   stock box, and may have none left (F173)
   * .note = `each` is called with every whole line since the last look; it goes on to the day's next file
   *   as one is closed, or at midnight, utc
   */
  follow: async (
    input: {
      scope: MechScope;
      every: IsoDuration;

      /** asked at each look: does anyone still read it? */
      getReader: () => 'here' | 'gone';
      now: () => IsoTimeStamp;
    },
    onRecord: (record: MechLedgerRecord) => void,
  ): Promise<void> => {
    const tellFresh = (from: LedgerOpen | null): void => {
      for (const record of readOn(from))
        if (isMechRecordInScope({ record, scope: input.scope }))
          onRecord(record);
    };

    // .note = deliberate mutation: one reader's own place, that no one else has
    let open = asOpenAtEnd(input);
    while (input.getReader() === 'here') {
      await sleep(input.every);
      const next = asOpenNow(input);
      tellFresh(open);
      if (!next) continue;
      if (open && open.ino === next.ino) {
        closeSync(next.file);
        continue;
      }

      // the file it read is closed, or its day is over: what is in the next one is all new
      if (open) closeSync(open.file);
      open = next;
      tellFresh(open);
    }
    if (open) closeSync(open.file);
  },

  /**
   * .what = the files it is in
   */
  parts: {
    get: {
      /** the oldest first: by day, and in a day by its number, the open one last */
      all: (): MechLedgerPart[] =>
        getAllDirEntriesOrNone({ dir: asDir() })
          .flatMap((name): MechLedgerPart[] => {
            const [, day, n] = PART.exec(name) ?? [];
            const stat = getFileStatOrNull({ path: join(asDir(), name) });
            if (!day || !stat) return [];
            return [{ name, day, n: n ? Number(n) : null, bytes: stat.size }];
          })
          .sort((a, b) =>
            a.day === b.day
              ? (a.n ?? Number.POSITIVE_INFINITY) -
                (b.n ?? Number.POSITIVE_INFINITY)
              : a.day < b.day
                ? -1
                : 1,
          ),
    },

    /**
     * .what = set a day's open file aside as its next part; the next line begins a new one
     *
     * .note = a peer that has the file open still writes its line there, so none is lost
     */
    close: (input: { day: string }): void => {
      const taken = daoMechLedger.parts.get
        .all()
        .flatMap((part) => (part.day === input.day ? [part.n ?? 0] : []));
      const n = Math.max(0, ...taken) + 1;
      renameSync(
        join(asDir(), `${input.day}.jsonl`),
        join(asDir(), `${input.day}.${n}.jsonl`),
      );
    },
    del: (input: { name: string }): void =>
      delFileSync({ path: join(asDir(), input.name) }),
  },
};

const asDir = (): string => join(getHomeDir(), '.rhachet/ledger');

/** a day's file that is read as it grows, and the part of a line that is not whole yet */
interface LedgerOpen {
  file: number;
  ino: number;
  at: number;
  rest: Buffer;
}

/** the file that lines go to today, from its start; null where none is there yet */
const asOpenNow = (input: { now: () => IsoTimeStamp }): LedgerOpen | null => {
  try {
    const file = openSync(
      join(asDir(), `${asDayOf({ at: input.now() })}.jsonl`),
      'r',
    );
    return { file, ino: fstatSync(file).ino, at: 0, rest: Buffer.alloc(0) };
  } catch (error) {
    if (asErrnoCode({ error }) === 'ENOENT') return null;
    throw error;
  }
};

const asOpenAtEnd = (input: { now: () => IsoTimeStamp }): LedgerOpen | null => {
  const open = asOpenNow(input);
  return open && { ...open, at: fstatSync(open.file).size };
};

/** .note = deliberate mutation: it moves that reader's own place on */
const readOn = (open: LedgerOpen | null): MechLedgerRecord[] => {
  if (!open) return [];
  const size = fstatSync(open.file).size;
  if (size <= open.at) return [];
  const fresh = Buffer.alloc(size - open.at);
  const read = readSync(open.file, fresh, 0, fresh.length, open.at);
  open.at += read;
  const text = Buffer.concat([open.rest, fresh.subarray(0, read)]);
  const end = text.lastIndexOf('\n') + 1;
  open.rest = text.subarray(end);
  return text
    .subarray(0, end)
    .toString('utf8')
    .split('\n')
    .flatMap((line) => {
      const record = asMechLedgerRecordOfLine({ line });
      return record ? [record] : [];
    });
};

const sleep = async (span: IsoDuration): Promise<void> =>
  new Promise((done) => setTimeout(done, toMilliseconds(span)));

/** a stamp is in utc, so its first ten letters are the day there */
const asDayOf = (input: { at: IsoTimeStamp }): string => input.at.slice(0, 10);
