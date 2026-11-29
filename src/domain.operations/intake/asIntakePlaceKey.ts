import { createHash } from 'node:crypto';

/**
 * .what = the identity of one kept turn: the transcript, the byte it starts at, and a hash of its
 *   text
 * .why = a byte alone stands in for a turn only while the transcript is the same file; a file
 *   replaced in place puts new turns at old bytes, and the text tells them apart, so the dedupe
 *   never drops a turn it has not seen
 */
export const asIntakePlaceKey = (input: {
  transcript: string;
  byte: number;
  text: string;
}): string =>
  `${input.transcript}:${input.byte}:${createHash('sha256').update(input.text).digest('hex').slice(0, 16)}`;
