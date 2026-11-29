import { createHash } from 'node:crypto';

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/**
 * .what = the id of one kept turn: its arrival in the intake, in ms, as 10 crockford chars, then 6
 *   hex chars of a hash of where it sits (`<transcript>:<byte>`)
 * .why = an id sorts by arrival, so a cursor is one id and `read` is every id past it; a turn that
 *   lands after a cursor was acked sorts past that cursor, whatever its own instant
 */
export const asIntakeIdOfTurn = (input: {
  arrivalMs: number;
  transcript: string;
  byte: number;
}): string => {
  const time = Array.from({ length: 10 }, (_, index) => {
    const shift = 5 * (9 - index);
    return CROCKFORD[Math.floor(input.arrivalMs / 2 ** shift) % 32];
  }).join('');
  const hash = createHash('sha256')
    .update(`${input.transcript}:${input.byte}`)
    .digest('hex')
    .slice(0, 6)
    .toUpperCase();
  return `${time}${hash}`;
};
