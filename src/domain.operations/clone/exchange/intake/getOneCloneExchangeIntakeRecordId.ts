import { createHash } from 'node:crypto';

/**
 * .what = the stable id of a human turn, from where it sits in its transcript and when it was sent
 * .why = one turn read twice (two stops, two readers, a reseed) must yield one id, so an append
 *   can skip a turn the intake already has
 *
 * .note = the turn's own timestamp is part of the id: a transcript the brain-cli rewrote can put a new
 *   turn at a byte an old turn sat at, and position alone would alias the two, so the new turn would be
 *   dropped as a twin of the old
 */
export const getOneCloneExchangeIntakeRecordId = (input: {
  transcript: string;
  byte: number;
  at: string;
}): string =>
  createHash('sha256')
    .update(`${input.transcript}:${input.byte}:${input.at}`)
    .digest('hex')
    .slice(0, 12);
