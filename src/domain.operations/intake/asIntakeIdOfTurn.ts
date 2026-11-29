import { createHash } from 'node:crypto';

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/**
 * .what = the id of one kept turn: its instant in ms as 10 crockford chars, then 6 hex chars of a
 *   hash of where it sits (`<transcript>:<byte>`)
 * .why = an id sorts by time, so a cursor is one id and `read` is every id past it; the same turn
 *   read twice (a retried Stop, a reset offset) casts the same id, so it is never appended twice
 */
export const asIntakeIdOfTurn = (input: {
  atMs: number;
  transcript: string;
  byte: number;
}): string => {
  const time = Array.from({ length: 10 }, (_, index) => {
    const shift = 5 * (9 - index);
    return CROCKFORD[Math.floor(input.atMs / 2 ** shift) % 32];
  }).join('');
  const hash = createHash('sha256')
    .update(`${input.transcript}:${input.byte}`)
    .digest('hex')
    .slice(0, 6)
    .toUpperCase();
  return `${time}${hash}`;
};
