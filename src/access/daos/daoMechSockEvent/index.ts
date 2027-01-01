import {
  asIsoTimeStamp,
  type IsoTimeStamp,
  toMillisecondsSinceEpoch,
} from 'iso-time';

import { MECH_SOCKS_DIR } from '@src/domain.objects/mech/MECH_SOCKS_DIR';
import {
  MechSockEventRecord,
  type MechSockRecipientRef,
} from '@src/domain.objects/mech/MechSockEventRecord';
import { asPathSegmentOfUri } from '@src/infra/filesystem/asPathSegmentOfUri';
import { asUriOfPathSegment } from '@src/infra/filesystem/asUriOfPathSegment';
import { delFileSync } from '@src/infra/filesystem/delFileSync';
import { genFileDurableDraft } from '@src/infra/filesystem/genFileDurableDraft';
import { getAllDirEntriesOrNone } from '@src/infra/filesystem/getAllDirEntriesOrNone';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { getFileStatOrNull } from '@src/infra/filesystem/getFileStatOrNull';
import { setFileDurable } from '@src/infra/filesystem/setFileDurable';
import { asJsonParsedOrNull } from '@src/infra/json/asJsonParsedOrNull';
import { setFileAtomic } from '@src/infra/setFileAtomic';

import { join } from 'node:path';
import { isMechSockEventRecord } from './isMechSockEventRecord';

const FOR_TREE = 'tree';
const LEDGER = '.ledger';
const OPEN = '.open';
const COUNT = '.count';
const DOC = '.json';
const CLOCK_SLACK_MS = 1000;

type Of = { tree: string };

/**
 * .what = how much one recipient was sent within a minute, and how many bytes of it no one has served
 */
export interface MechSockCount {
  /** minutes since the epoch */
  minute: number;
  events: number;
  bytes: number;
}

/**
 * .what = an event's file as a dir lists it, with no read of what is in it
 */
export interface MechSockEventFile {
  path: string;
  bytes: number;

  /** when it was last written, by the disk's own time for the file */
  writtenAt: IsoTimeStamp;
  status: 'open' | 'done';
}

/**
 * .what = the events of each sock on disk: one file per event, and per event that isn't done an empty name
 * .why = `kept` is said to a sender once the file is there after a power cut too. a wake and a stop find what is
 *   owed by the names in `.open/`, with no read of the rest
 *
 * .note = it takes no lock: whoever changes an event has the lock of its recipient
 * .note = a name in `.open/` is there before the event's own file, and goes after that file says it is done. so
 *   a crash leaves at most a name with no event owed, and whoever has the lock may take it away
 * .note = the file goes by the exid, cut to what a name may have. two exids never share one
 */
export const daoMechSockEvent = {
  get: {
    one: (
      input: Of & MechSockRecipientRef & { exid: string },
    ): MechSockEventRecord | null => getOneOfFile({ path: asEventPath(input) }),

    /** each one, done or not */
    all: (input: Of & MechSockRecipientRef): MechSockEventRecord[] =>
      getAllDirEntriesOrNone({ dir: asRecipientDir(input) }).flatMap((name) => {
        if (!name.endsWith(DOC)) return [];
        const found = getOneOfFile({ path: join(asRecipientDir(input), name) });
        return found ? [found] : [];
      }),

    /** each one whose file was written since, by the dir alone, so the rest are never read */
    writtenSince: (
      input: Of & MechSockRecipientRef & { since: IsoTimeStamp },
    ): MechSockEventRecord[] => {
      // a file's time is by the kernel's coarser clock, a little behind ours
      const sinceMs = toMillisecondsSinceEpoch(input.since) - CLOCK_SLACK_MS;
      return daoMechSockEvent.get
        .files(input)
        .flatMap(({ path, writtenAt }) => {
          const found =
            toMillisecondsSinceEpoch(writtenAt) < sinceMs
              ? null
              : getOneOfFile({ path });
          return found ? [found] : [];
        });
    },

    /** the ones that were written last and are wanted, the latest first, so no more are read than it takes */
    latest: (
      input: Of &
        MechSockRecipientRef & {
          most: number;
          isWanted: (event: MechSockEventRecord) => boolean;
        },
    ): { event: MechSockEventRecord; writtenAt: IsoTimeStamp }[] => {
      const found: { event: MechSockEventRecord; writtenAt: IsoTimeStamp }[] =
        [];
      for (const { path, writtenAt } of daoMechSockEvent.get.files(input)) {
        if (found.length >= input.most) break;
        const event = getOneOfFile({ path });
        if (event && input.isWanted(event)) found.push({ event, writtenAt });
      }
      return found;
    },

    /** whom a sock has any event for, done or not */
    recipients: (
      input: Of & Pick<MechSockRecipientRef, 'trigg'>,
    ): MechSockRecipientRef[] => {
      const { trigg } = input;
      const dir = join(input.tree, MECH_SOCKS_DIR, asLedgerName({ trigg }));
      return getAllDirEntriesOrNone({ dir })
        .filter((name) => !name.endsWith(OPEN) && !name.endsWith(COUNT))
        .flatMap((name) => [{ trigg, clone: name === FOR_TREE ? null : name }]);
    },

    /** each one that isn't done, and the names in `.open/` that no such event is behind */
    open: (
      input: Of & MechSockRecipientRef,
    ): { events: MechSockEventRecord[]; stale: string[] } => {
      const events: MechSockEventRecord[] = [];
      const stale: string[] = [];
      const dir = asRecipientDir(input);
      for (const name of getAllDirEntriesOrNone({ dir: `${dir}${OPEN}` })) {
        const path = join(dir, `${name}${DOC}`);
        const event = getOneOfFile({ path });
        if (event && !isDone(event)) {
          events.push(event);
          continue;
        }

        // one that is there and can't be read may be owed yet, so its name stays
        if (event || !getFileStatOrNull({ path }))
          stale.push(join(`${dir}${OPEN}`, name));
      }
      return { events, stale };
    },

    /** whom each sock has an event for that isn't done */
    recipientsOpen: (
      input: Of & { trigg: MechSockRecipientRef['trigg'] | null },
    ): MechSockRecipientRef[] => {
      const dir = join(input.tree, MECH_SOCKS_DIR);
      const ledgers =
        input.trigg === null
          ? getAllDirEntriesOrNone({ dir }).filter((name) =>
              name.endsWith(LEDGER),
            )
          : [asLedgerName({ trigg: input.trigg })];
      return ledgers.flatMap((ledger) =>
        getAllDirEntriesOrNone({ dir: join(dir, ledger) }).flatMap((name) => {
          const names = name.endsWith(OPEN)
            ? getAllDirEntriesOrNone({ dir: join(dir, ledger, name) })
            : [];
          if (names.length === 0) return [];

          // a source's dir may have had its name cut, and then an event of it says which it is
          const recipient = name.slice(0, -OPEN.length);
          const source = asUriOfPathSegment({
            segment: ledger.slice(0, -LEDGER.length),
          });
          const trigg =
            input.trigg ??
            (source === null
              ? getFirstOfFiles({
                  dir: join(dir, ledger, recipient),
                  names,
                })?.trigg
              : (`sock://${source}` as const));
          return trigg
            ? [{ trigg, clone: recipient === FOR_TREE ? null : recipient }]
            : [];
        }),
      );
    },

    /**
     * each file of a recipient's, by the dir alone, the latest first
     *
     * .note = put in order by the disk's finer clock, since two within one ms have the same `writtenAt`. a later sort
     *   by `writtenAt` leaves those two as they are here
     */
    files: (input: Of & MechSockRecipientRef): MechSockEventFile[] => {
      const dir = asRecipientDir(input);
      const open = new Set(getAllDirEntriesOrNone({ dir: `${dir}${OPEN}` }));
      return getAllDirEntriesOrNone({ dir })
        .flatMap((name) => {
          const path = join(dir, name);
          const stat = name.endsWith(DOC) ? getFileStatOrNull({ path }) : null;
          return stat ? [{ name, path, stat }] : [];
        })
        .sort((a, b) => b.stat.mtimeMs - a.stat.mtimeMs)
        .flatMap(({ name, path, stat }) => [
          {
            path,
            bytes: stat.size,
            writtenAt: asIsoTimeStamp(new Date(stat.mtimeMs)),
            status: open.has(name.slice(0, -DOC.length)) ? 'open' : 'done',
          },
        ]);
    },
  },

  /** the slow part of a new event, done before its recipient's lock is taken. `land` is for whoever has that lock */
  genDraft: (
    input: Of & { event: MechSockEventRecord },
  ): { land: () => 'landed' | 'taken'; drop: () => void } => {
    const ref = { tree: input.tree, ...input.event };
    const draft = genFileDurableDraft(
      { path: asEventPath(ref), content: asText(input.event) },
      { mode: 0o600 },
    );
    return {
      drop: draft.drop,
      land: () => {
        const path = asOpenPath(ref);
        setFileDurable(
          { path, content: '', atPeer: 'replace' },
          { mode: 0o600 },
        );
        return draft.land({ atPeer: 'refuse' });
      },
    };
  },
  set: {
    /** what became of it. where it is done now, its name in `.open/` goes after; where it is owed anew, comes before */
    upsert: (input: Of & { event: MechSockEventRecord }): void => {
      const ref = { tree: input.tree, ...input.event };
      const open = asOpenPath(ref);
      const status = isDone(input.event) ? 'done' : 'open';
      if (status === 'open' && !getFileStatOrNull({ path: open }))
        setFileDurable(
          { path: open, content: '', atPeer: 'replace' },
          { mode: 0o600 },
        );
      setFileDurable(
        {
          path: asEventPath(ref),
          content: asText(input.event),
          atPeer: 'replace',
        },
        { mode: 0o600 },
      );
      if (status === 'done') delFileSync({ path: open });
    },
  },

  /** as if it was never sent */
  del: (input: Of & MechSockRecipientRef & { exid: string }): void => {
    delFileSync({ path: asEventPath(input) });
    delFileSync({ path: asOpenPath(input) });
  },

  /** one figure that can be worked out again: null where it is gone, or can't be read */
  count: {
    get: (input: Of & MechSockRecipientRef): MechSockCount | null => {
      const text = getFileContentOrNull({ path: asCountPath(input) }) ?? '';
      const [, minute, events, bytes] =
        /^(\d+) (\d+) (\d+)\n$/.exec(text) ?? [];
      return minute && events && bytes
        ? {
            minute: Number(minute),
            events: Number(events),
            bytes: Number(bytes),
          }
        : null;
    },
    set: (input: Of & MechSockRecipientRef & { count: MechSockCount }): void =>
      setFileAtomic(
        {
          path: asCountPath(input),
          content: `${input.count.minute} ${input.count.events} ${input.count.bytes}\n`,
        },
        { mode: 0o600 },
      ),
  },
};

/**
 * .what = is there no more to do for it, and no one to be told of it?
 */
const isDone = (event: MechSockEventRecord): boolean =>
  event.dropped !== null ||
  Object.values(event.triggs).every(({ status }) => status === 'served');

const asLedgerName = (input: { trigg: string }): string =>
  `${asPathSegmentOfUri({ uri: input.trigg.replace(/^sock:\/\//, '') })}${LEDGER}`;

const asRecipientDir = (input: Of & MechSockRecipientRef): string =>
  join(
    input.tree,
    MECH_SOCKS_DIR,
    asLedgerName(input),
    input.clone === null ? FOR_TREE : asPathSegmentOfUri({ uri: input.clone }),
  );
const asCountPath = (input: Of & MechSockRecipientRef): string =>
  `${asRecipientDir(input)}${COUNT}`;
const asEventPath = (
  input: Of & MechSockRecipientRef & { exid: string },
): string =>
  join(
    asRecipientDir(input),
    `${asPathSegmentOfUri({ uri: input.exid })}${DOC}`,
  );
const asOpenPath = (
  input: Of & MechSockRecipientRef & { exid: string },
): string =>
  join(
    `${asRecipientDir(input)}${OPEN}`,
    asPathSegmentOfUri({ uri: input.exid }),
  );

const asText = (event: MechSockEventRecord): string =>
  `${JSON.stringify(event)}\n`;

const getFirstOfFiles = (input: {
  dir: string;
  names: string[];
}): MechSockEventRecord | null => {
  for (const name of input.names) {
    const found = getOneOfFile({ path: join(input.dir, `${name}${DOC}`) });
    if (found) return found;
  }
  return null;
};

const getOneOfFile = (input: { path: string }): MechSockEventRecord | null => {
  const content = getFileContentOrNull(input);
  const read = content === null ? null : asJsonParsedOrNull({ content });
  return isMechSockEventRecord(read) ? new MechSockEventRecord(read) : null;
};
