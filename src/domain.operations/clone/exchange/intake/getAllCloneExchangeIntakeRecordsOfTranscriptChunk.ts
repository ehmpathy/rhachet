import type { CloneExchangeIntakeRecord } from '@src/domain.objects/CloneExchangeIntakeRecord';

import { asCloneExchangeIntakeRecordOfTranscriptLine } from './asCloneExchangeIntakeRecordOfTranscriptLine';

const NEWLINE = 0x0a;

/**
 * .what = the human turns one chunk of a transcript contains, and where the next read starts
 * .why = the capture reads a bounded chunk past its offset; only whole lines are parsed, so a line the
 *   brain-cli has half written is read whole at the next stop, from the same offset
 *
 * .note = `byteEnd` is the offset just past the last whole line parsed, so the next chunk starts on a line
 * .note = a chunk that fills the bound with no newline is a line longer than the bound (a huge tool
 *   result): it is skipped, not kept. the offset moves to the chunk's end and `isSkip` is set, so the
 *   next chunk drops bytes up to the line's newline, then parses on. each stop reads one bounded chunk
 *   per transcript, whatever the line
 * .note = each record's `byte` is the offset of its line's first byte in the transcript, which is what
 *   makes its id stable across re-reads
 */
export const getAllCloneExchangeIntakeRecordsOfTranscriptChunk = (input: {
  chunk: Buffer;
  byteStart: number;
  transcript: string;
  /** true when this chunk filled the read bound, so it may end mid-line */
  isBounded: boolean;
  /** true when the offset sits inside a line the capture skips */
  isSkip: boolean;
}): {
  records: CloneExchangeIntakeRecord[];
  byteEnd: number;
  isSkip: boolean;
} => {
  // .note = deliberate mutation: `pos` and `records` are locals of one scan over a byte buffer
  let pos = 0;

  // inside a skipped line: drop bytes up to its newline
  if (input.isSkip) {
    const newline = input.chunk.indexOf(NEWLINE);
    if (newline < 0)
      return {
        records: [],
        byteEnd: input.byteStart + input.chunk.length,
        isSkip: true,
      };
    pos = newline + 1;
  }

  // each whole line, in order
  const records: CloneExchangeIntakeRecord[] = [];
  while (pos < input.chunk.length) {
    const newline = input.chunk.indexOf(NEWLINE, pos);
    if (newline < 0) break;
    const record = asCloneExchangeIntakeRecordOfTranscriptLine({
      line: input.chunk.toString('utf8', pos, newline),
      transcript: input.transcript,
      byte: input.byteStart + pos,
    });
    if (record) records.push(record);
    pos = newline + 1;
  }

  // a bounded chunk with no whole line is a line past the bound
  const isLineBeyondBound =
    input.isBounded && pos === 0 && input.chunk.length > 0;
  if (isLineBeyondBound)
    return {
      records,
      byteEnd: input.byteStart + input.chunk.length,
      isSkip: true,
    };

  return { records, byteEnd: input.byteStart + pos, isSkip: false };
};
