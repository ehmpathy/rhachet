import { asIsoTimeStamp } from 'iso-time';

import { createHash } from 'node:crypto';
import {
  appendFileSync,
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  readSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { asIntakeIdOfTurn } from './asIntakeIdOfTurn';
import {
  asIntakeTurnOfTranscriptRecord,
  type IntakeMarks,
} from './asIntakeTurnOfTranscriptRecord';
import type { IntakeEntry } from './getAllIntakeEntries';

/**
 * .what = a lock older than this is a crashed capture's; it is taken over
 */
const LOCK_STALE_MS = 60_000;

/**
 * .what = whether a thrown value is an fs error of one errno code
 */
const isErrnoOf = (input: { error: unknown; code: string }): boolean =>
  typeof input.error === 'object' &&
  input.error !== null &&
  Reflect.get(input.error, 'code') === input.code;

/**
 * .what = take the lock of one transcript, or false where a live capture already owns it
 * .note = `wx` creates the file or fails: one atomic step, so two Stops never both read
 */
const genIntakeLock = (input: { lockPath: string; nowMs: number }): boolean => {
  const take = (): boolean => {
    try {
      closeSync(openSync(input.lockPath, 'wx'));
      return true;
    } catch (error) {
      // an fs error may come from another realm (jest), so its code is read by shape, never by
      //   `instanceof Error`
      if (isErrnoOf({ error, code: 'EEXIST' })) return false;
      throw error;
    }
  };
  if (take()) return true;
  const isStale =
    existsSync(input.lockPath) &&
    input.nowMs - statSync(input.lockPath).mtimeMs > LOCK_STALE_MS;
  if (!isStale) return false;
  unlinkSync(input.lockPath);
  return take();
};

/**
 * .what = the bytes of a file from an offset to its end
 */
const asBytesFromOffset = (input: { path: string; offset: number }): Buffer => {
  const size = statSync(input.path).size;
  const buffer = Buffer.alloc(Math.max(0, size - input.offset));
  if (!buffer.length) return buffer;
  const fd = openSync(input.path, 'r');
  try {
    readSync(fd, buffer, 0, buffer.length, input.offset);
  } finally {
    closeSync(fd);
  }
  return buffer;
};

/**
 * .what = the whole lines of a byte span, each with the byte it starts at
 */
const asLinesWithBytes = (input: {
  bytes: Buffer;
  offset: number;
}): Array<{ line: string; byte: number }> => {
  const starts = [
    0,
    ...input.bytes.reduce<number[]>(
      (found, value, index) => (value === 0x0a ? [...found, index + 1] : found),
      [],
    ),
  ];
  return starts.slice(0, -1).flatMap((start, index) => [
    {
      line: input.bytes
        .subarray(start, (starts[index + 1] ?? start + 1) - 1)
        .toString('utf-8'),
      byte: input.offset + start,
    },
  ]);
};

/**
 * .what = one json record of a transcript line, or null where the line is no json
 */
const asRecordOfLine = (input: { line: string }): unknown => {
  try {
    return JSON.parse(input.line);
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
};

/**
 * .what = the instant of a turn: its own timestamp, else the capture's
 */
const asAtOfTurn = (input: { at: string | null; nowMs: number }): string => {
  const parsed = input.at === null ? Number.NaN : Date.parse(input.at);
  return asIsoTimeStamp(
    new Date(Number.isFinite(parsed) ? parsed : input.nowMs),
  );
};

/**
 * .what = read the transcript bytes past this clone's offset, keep each human turn once, and move
 *   the offset
 * .why = the one read of the transcript at Stop that every consumer shares (#857): an idle Stop
 *   reads no byte; a turn already kept is never appended twice
 *
 * .note = only whole lines are read: a line still in flight (no `\n` yet) waits for the next Stop
 * .note = the offset sits at `<intake>/offset.<hash of transcript path>`; a transcript shorter than
 *   its offset (rotated or cut) is read again from byte 0, and the id dedupe absorbs the overlap
 * .note = an entry lands in the day file of its own instant (UTC)
 * .note = `isLocked`: a live capture of the same transcript owns the lock; this one reads naught,
 *   and the next Stop catches up from the offset it leaves
 */
export const genIntakeCapture = (input: {
  transcriptPath: string;
  intakeDir: string;
  marks: IntakeMarks;
  nowMs: number;
}): {
  kept: number;
  doubtful: number;
  dropped: number;
  isLocked: boolean;
} => {
  const naught = { kept: 0, doubtful: 0, dropped: 0, isLocked: false };
  if (!existsSync(input.transcriptPath)) return naught;
  mkdirSync(input.intakeDir, { recursive: true });
  const tag = createHash('sha256')
    .update(input.transcriptPath)
    .digest('hex')
    .slice(0, 16);
  const lockPath = join(input.intakeDir, `lock.${tag}`);
  const offsetPath = join(input.intakeDir, `offset.${tag}`);
  if (!genIntakeLock({ lockPath, nowMs: input.nowMs }))
    return { ...naught, isLocked: true };
  try {
    // the bytes past the offset, whole lines only
    const offsetSaved = existsSync(offsetPath)
      ? Number(readFileSync(offsetPath, 'utf-8').trim()) || 0
      : 0;
    const size = statSync(input.transcriptPath).size;
    const offset = offsetSaved > size ? 0 : offsetSaved;
    const bytes = asBytesFromOffset({ path: input.transcriptPath, offset });
    const lastNewline = bytes.lastIndexOf(0x0a);
    if (lastNewline < 0) return naught;

    // each whole line, judged by the one filter
    const judged = asLinesWithBytes({
      bytes: bytes.subarray(0, lastNewline + 1),
      offset,
    }).flatMap(({ line, byte }) => [
      {
        byte,
        turn: asIntakeTurnOfTranscriptRecord({
          record: asRecordOfLine({ line }),
          marks: input.marks,
        }),
      },
    ]);
    const entries = judged.flatMap(({ turn, byte }): IntakeEntry[] => {
      if (turn.kind !== 'keep') return [];
      const at = asAtOfTurn({ at: turn.at, nowMs: input.nowMs });
      return [
        {
          id: asIntakeIdOfTurn({
            atMs: Date.parse(at),
            transcript: input.transcriptPath,
            byte,
          }),
          at,
          text: turn.text,
          transcript: input.transcriptPath,
          byte,
          ...(turn.origin === 'doubtful' ? { origin: turn.origin } : {}),
        },
      ];
    });

    // each entry into its day file, once
    const dayPathOf = (entry: IntakeEntry): string =>
      join(input.intakeDir, `${entry.at.slice(0, 10)}.jsonl`);
    const entriesNew = entries.filter(
      (entry) =>
        !(
          existsSync(dayPathOf(entry)) &&
          readFileSync(dayPathOf(entry), 'utf-8').includes(`"id":"${entry.id}"`)
        ),
    );
    entriesNew.forEach((entry) =>
      appendFileSync(dayPathOf(entry), `${JSON.stringify(entry)}\n`),
    );

    // the offset moves past the last whole line
    const offsetTemp = `${offsetPath}.tmp.${process.pid}`;
    writeFileSync(offsetTemp, `${offset + lastNewline + 1}\n`);
    renameSync(offsetTemp, offsetPath);
    return {
      kept: entriesNew.filter((entry) => entry.origin === undefined).length,
      doubtful: entriesNew.filter((entry) => entry.origin === 'doubtful')
        .length,
      dropped: judged.filter(({ turn }) => turn.kind === 'drop').length,
      isLocked: false,
    };
  } finally {
    unlinkSync(lockPath);
  }
};
