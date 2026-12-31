import { asIsoTimeStamp } from 'iso-time';

import type { CloneExchangeIntakeRecord } from '@src/domain.objects/CloneExchangeIntakeRecord';
import { getCloneHistoryDir } from '@src/domain.operations/clone/getCloneHistoryDir';
import { isErrnoEnoent } from '@src/infra/filesystem/isErrnoEnoent';

import {
  closeSync,
  mkdirSync,
  openSync,
  readSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { asCloneExchangeIntakeTranscriptOfFileName } from './asCloneExchangeIntakeTranscriptOfFileName';
import { getAllCloneExchangeIntakeRecordsOfTranscriptChunk } from './getAllCloneExchangeIntakeRecordsOfTranscriptChunk';
import { getAllCloneExchangeIntakeRecordsOldestFirst } from './getAllCloneExchangeIntakeRecordsOldestFirst';
import { getAllCloneExchangeIntakeRecordsWithoutSayTexts } from './getAllCloneExchangeIntakeRecordsWithoutSayTexts';
import { getAllCloneExchangeIntakeSayTexts } from './getAllCloneExchangeIntakeSayTexts';
import { getAllCloneExchangeIntakeTranscriptFileNames } from './getAllCloneExchangeIntakeTranscriptFileNames';
import { getOneCloneExchangeIntakeOffset } from './getOneCloneExchangeIntakeOffset';
import { getOneCloneExchangeIntakeRecordLast } from './getOneCloneExchangeIntakeRecordLast';
import { setCloneExchangeIntakeOffset } from './setCloneExchangeIntakeOffset';
import { setCloneExchangeIntakeRecords } from './setCloneExchangeIntakeRecords';
import { setCloneExchangeIntakeSayTextsUsed } from './setCloneExchangeIntakeSayTextsUsed';

/** the most bytes one transcript yields to one capture */
export const CLONE_EXCHANGE_INTAKE_READ_BOUND = 1024 * 1024;

/**
 * .what = read every transcript a clone links, from each one's offset, and append the human turns
 * .why = the one writer of the intake: it runs at a stop, reads only bytes past each offset (at most
 *   one bound per transcript), and keeps the words a human typed
 *
 * .note = reads each `history/*.jsonl`, not only the current transcript, so the tail of a session that
 *   ended with no stop (a Ctrl-C, a closed terminal) lands at the clone's next stop
 * .note = the caller owns the lock: one capture at a time per clone, under the repo mutex keyed on the
 *   intake dir (`setCloneExchangeIntakeStop` takes it). this op never takes it, since the mutex is
 *   not reentrant and the consumers run under the same lock
 * .note = a transcript that shrank below its offset is reseeded: the offset moves to the end, and only
 *   the last human turn of its tail is kept
 * .note = `.stamp` is touched with the time the capture began, so a byte appended mid-read still reads
 *   as newer than the stamp at the next stop
 */
export const setCloneExchangeIntakeCapture = (input: {
  cloneDir: string;
}): {
  kept: number;
  /** a transcript still has whole lines past the bound, so another capture is owed */
  isMore: boolean;
  reseeded: { transcript: string; offset: number; size: number }[];
} => {
  const intakeDir = join(input.cloneDir, '.intake');
  mkdirSync(intakeDir, { recursive: true, mode: 0o700 });
  const startedAt = new Date();

  // every transcript the clone links
  const historyDir = getCloneHistoryDir({ cloneDir: input.cloneDir });
  const names = getAllCloneExchangeIntakeTranscriptFileNames({ historyDir });

  // the human turns past each transcript's offset
  const reads = names.flatMap((name) => {
    const read = getOneReadOfTranscript({
      intakeDir,
      transcript: asCloneExchangeIntakeTranscriptOfFileName({ name }),
      path: join(historyDir, name),
    });
    return read ? [read] : [];
  });

  // drop the turns a `clone say` typed, each ledger text once
  const texts = getAllCloneExchangeIntakeSayTexts({ intakeDir });
  const { records, textsUsed } =
    getAllCloneExchangeIntakeRecordsWithoutSayTexts({
      records: getAllCloneExchangeIntakeRecordsOldestFirst({
        records: reads.flatMap((read) => read.records),
      }),
      texts,
    });

  // append first, then move the offsets: a crash between the two re-reads, and the id dedupes
  const { appended } = setCloneExchangeIntakeRecords({
    intakeDir,
    records,
    arrivedAt: asIsoTimeStamp(startedAt),
  });
  reads.forEach((read) =>
    setCloneExchangeIntakeOffset({
      intakeDir,
      transcript: read.transcript,
      byte: read.byteEnd,
      isSkip: read.isSkip,
    }),
  );

  // strike the matched ledger texts off last: a fault before this line re-reads the same bytes with the
  // texts unused, so a said turn is dropped again and never kept as a human's. the ledger itself is
  // never rewritten, so a say that lands mid-capture is never lost
  setCloneExchangeIntakeSayTextsUsed({ intakeDir, texts: textsUsed });

  // stamp the capture with the time it began
  const pathStamp = join(intakeDir, '.stamp');
  writeFileSync(pathStamp, '', { mode: 0o600 });
  utimesSync(pathStamp, startedAt, startedAt);

  return {
    kept: appended,
    isMore: reads.some((read) => read.isMore),
    reseeded: reads.flatMap((read) =>
      read.reseeded ? [{ transcript: read.transcript, ...read.reseeded }] : [],
    ),
  };
};

/**
 * .what = one bounded read of one transcript, from its offset
 * .note = null when the transcript has no new byte, or its link is broken
 */
const getOneReadOfTranscript = (input: {
  intakeDir: string;
  transcript: string;
  path: string;
}): {
  transcript: string;
  records: CloneExchangeIntakeRecord[];
  byteEnd: number;
  isSkip: boolean;
  isMore: boolean;
  reseeded: { offset: number; size: number } | null;
} | null => {
  // a broken link has no transcript to read
  // .note = deliberate mutation: `size` is assigned once, inside the try that allowlists one errno
  let size: number;
  try {
    size = statSync(input.path).size;
  } catch (error) {
    if (isErrnoEnoent(error)) return null;
    throw error;
  }

  const offset = getOneCloneExchangeIntakeOffset({
    intakeDir: input.intakeDir,
    transcript: input.transcript,
  });

  // no new byte: naught to read
  if (size === offset.byte && !offset.isSkip) return null;

  // a transcript that shrank below its offset: read its tail, keep its last turn
  const isReseed = size < offset.byte;
  const byteStart = isReseed
    ? Math.max(0, size - CLONE_EXCHANGE_INTAKE_READ_BOUND)
    : offset.byte;
  const chunk = getOneChunkOfFile({
    path: input.path,
    byteStart,
    bound: Math.min(CLONE_EXCHANGE_INTAKE_READ_BOUND, size - byteStart),
  });
  const parsed = getAllCloneExchangeIntakeRecordsOfTranscriptChunk({
    chunk,
    byteStart,
    transcript: input.transcript,
    isBounded: chunk.length >= CLONE_EXCHANGE_INTAKE_READ_BOUND,
    // a tail read that starts mid-file starts mid-line
    isSkip: isReseed ? byteStart > 0 : offset.isSkip,
  });

  return {
    transcript: input.transcript,
    records: isReseed
      ? getAllRecordsLastOfReseed({ records: parsed.records })
      : parsed.records,
    byteEnd: parsed.byteEnd,
    isSkip: parsed.isSkip,
    // the bound cut whole lines off, so the next stop owes another read; a torn last line that waits for
    // its newline is no cause to read again
    isMore:
      !isReseed &&
      chunk.length >= CLONE_EXCHANGE_INTAKE_READ_BOUND &&
      parsed.byteEnd < size,
    reseeded: isReseed ? { offset: offset.byte, size } : null,
  };
};

/**
 * .what = the one record a reseed keeps (the last human turn of the tail), or none
 */
const getAllRecordsLastOfReseed = (input: {
  records: CloneExchangeIntakeRecord[];
}): CloneExchangeIntakeRecord[] => {
  const last = getOneCloneExchangeIntakeRecordLast({ records: input.records });
  return last ? [last] : [];
};

/**
 * .what = up to `bound` bytes of a file, from `byteStart`
 */
const getOneChunkOfFile = (input: {
  path: string;
  byteStart: number;
  bound: number;
}): Buffer => {
  const fd = openSync(input.path, 'r');
  try {
    const buffer = Buffer.alloc(input.bound);
    const read = readSync(fd, buffer, 0, input.bound, input.byteStart);
    return buffer.subarray(0, read);
  } finally {
    closeSync(fd);
  }
};
