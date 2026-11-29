import { asIsoDateStamp, asIsoTimeStamp } from 'iso-time';

import { asJsonObjectOrNull } from '@src/infra/asJsonObjectOrNull';
import { setFileAtomic } from '@src/infra/setFileAtomic';

import { createHash, randomBytes } from 'node:crypto';
import {
  appendFileSync,
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  readSync,
  statSync,
} from 'node:fs';
import { join } from 'node:path';
import { asIntakeArrivalMsOfId } from './asIntakeArrivalMsOfId';
import { asIntakeIdOfTurn } from './asIntakeIdOfTurn';
import { asIntakePlaceKey } from './asIntakePlaceKey';
import {
  asIntakeTurnOfTranscriptRecord,
  type IntakeMarks,
} from './asIntakeTurnOfTranscriptRecord';
import { delIntakeLock } from './delIntakeLock';
import { genIntakeLock } from './genIntakeLock';
import { getAllIntakeEntries, type IntakeEntry } from './getAllIntakeEntries';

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
 * .what = the instant of a turn: its own timestamp, else the capture's
 */
const asAtOfTurn = (input: { at: string | null; nowMs: number }): string => {
  const parsed = input.at === null ? Number.NaN : Date.parse(input.at);
  return asIsoTimeStamp(
    new Date(Number.isFinite(parsed) ? parsed : input.nowMs),
  );
};

/**
 * .what = the arrival instant of the next capture: now, or one ms past the last id the intake has,
 *   whichever is later
 * .why = ids then rise in arrival order, so a turn captured late still sorts past every cursor a
 *   consumer acked before it landed
 */
const asIntakeArrivalMsNext = (input: {
  idLast: string | null;
  nowMs: number;
}): number => {
  const lastMs =
    input.idLast === null ? null : asIntakeArrivalMsOfId({ id: input.idLast });
  return lastMs === null ? input.nowMs : Math.max(input.nowMs, lastMs + 1);
};

/**
 * .what = end a file with `\n` where its last byte is not one
 * .why = a crash mid-append leaves a torn line; the next append then starts a line of its own,
 *   and the reader skips the torn one, never the entry after it
 */
const setFileTailHealed = (input: { path: string }): void => {
  const size = statSync(input.path, { throwIfNoEntry: false })?.size ?? 0;
  if (!size) return;
  const tail = asBytesFromOffset({ path: input.path, offset: size - 1 });
  if (tail[0] !== 0x0a) appendFileSync(input.path, '\n');
};

/**
 * .what = read the transcript bytes past this clone's offset, keep each human turn once, and move
 *   the offset
 * .why = the one read of the transcript at Stop that every consumer shares (#857): an idle Stop
 *   reads no byte; a turn already kept is never appended twice
 *
 * .note = only whole lines are read: a line still in flight (no `\n` yet) waits for the next Stop
 * .note = the offset sits at `<intake>/offset.<hash of transcript path>`; a transcript shorter than
 *   its offset (rotated or cut) is read again from byte 0, and the dedupe on the turn's place and
 *   text (`asIntakePlaceKey`) absorbs the overlap; a file replaced in place keeps its new turns
 * .note = the dedupe reads every day file: a replay from byte 0 can span days, so a read of the
 *   newest day alone would double the turns of the days before it
 * .note = one lock per intake, never per transcript: every clone of an actor shares the intake,
 *   so ids are cast and appended by one capture at a time
 * .note = an id encodes arrival, never the turn's own instant: a cursor then never skips a turn
 *   captured after it was acked. `at` still names the turn's own instant
 * .note = new entries land in the day file of their arrival (UTC)
 * .note = `isLocked`: a live capture owns the lock; this one reads naught, and the next Stop
 *   catches up from the offset it leaves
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
  const lockPath = join(input.intakeDir, 'lock');
  const offsetPath = join(input.intakeDir, `offset.${tag}`);
  const token = `${process.pid}.${randomBytes(6).toString('hex')}`;
  if (!genIntakeLock({ lockPath, token, nowMs: input.nowMs }))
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
          record: asJsonObjectOrNull({ content: line }),
          marks: input.marks,
        }),
      },
    ]);
    const turnsKept = judged.flatMap(({ turn, byte }) =>
      turn.kind === 'keep' ? [{ turn, byte }] : [],
    );

    // the turns the intake has not kept yet, each cast an id past the last one it has
    const { entries: entriesKnown } = turnsKept.length
      ? getAllIntakeEntries({ intakeDir: input.intakeDir })
      : { entries: [] };
    const placesKnown = new Set(
      entriesKnown.flatMap((entry) => [asIntakePlaceKey(entry)]),
    );
    const arrivalMs = asIntakeArrivalMsNext({
      idLast: entriesKnown[entriesKnown.length - 1]?.id ?? null,
      nowMs: input.nowMs,
    });
    const entriesNew = turnsKept
      .filter(
        ({ turn, byte }) =>
          !placesKnown.has(
            asIntakePlaceKey({
              transcript: input.transcriptPath,
              byte,
              text: turn.text,
            }),
          ),
      )
      .flatMap(({ turn, byte }, index): IntakeEntry[] => [
        {
          id: asIntakeIdOfTurn({
            arrivalMs: arrivalMs + index,
            transcript: input.transcriptPath,
            byte,
          }),
          at: asAtOfTurn({ at: turn.at, nowMs: input.nowMs }),
          text: turn.text,
          transcript: input.transcriptPath,
          byte,
          ...(turn.origin === 'doubtful' ? { origin: turn.origin } : {}),
        },
      ]);

    // each entry into the day file of its arrival, after a tail a crash left torn
    const dayPath = join(
      input.intakeDir,
      `${asIsoDateStamp(asIsoTimeStamp(new Date(arrivalMs)))}.jsonl`,
    );
    if (entriesNew.length) {
      setFileTailHealed({ path: dayPath });
      appendFileSync(
        dayPath,
        entriesNew.flatMap((entry) => [`${JSON.stringify(entry)}\n`]).join(''),
      );
    }

    // the offset moves past the last whole line
    setFileAtomic({
      path: offsetPath,
      content: `${offset + lastNewline + 1}\n`,
    });
    return {
      kept: entriesNew.filter((entry) => entry.origin === undefined).length,
      doubtful: entriesNew.filter((entry) => entry.origin === 'doubtful')
        .length,
      dropped: judged.filter(({ turn }) => turn.kind === 'drop').length,
      isLocked: false,
    };
  } finally {
    delIntakeLock({ lockPath, token });
  }
};
