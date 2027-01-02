import { ConstraintError } from 'helpful-errors';

import { asFnv64Hex } from '@src/infra/hash/asFnv64Hex';

/** the most bytes a segment has: a file name may have 255, and a suffix may come after it */
const PATH_SEGMENT_BYTES_MOST = 200;

/** what a cut segment has between its first part and its hash; no whole one ever has it bare */
const PATH_SEGMENT_CUT_SIGN = '~';

/** what a segment may have as it is; any other byte is percent-encoded */
const PLAIN = /[A-Za-z0-9._-]/;

/** the names that already have a sense in a path: this dir, the one above, and our own word for every one */
const NAMES_TAKEN = ['.', '..', 'all'];

/**
 * .what = a uri → one segment of a path
 * .why = an address has slashes and colons, and is a dir's name on disk; two addresses never share one
 *
 * .note = past 200 bytes it is cut, and ends in a hash of the whole uri, so it is still its own
 * .note = the gate, in rust, writes the same: both are tested by `src/.test/assets/mech/pathSegments.tsv`
 */
export const asPathSegmentOfUri = (input: { uri: string }): string => {
  if (input.uri === '')
    throw new ConstraintError('an empty uri has no path segment', { input });

  // encode each byte that a segment may not have as it is
  const encoded = Array.from(Buffer.from(input.uri, 'utf-8'), (byte) => {
    const char = String.fromCharCode(byte);
    return PLAIN.test(char) ? char : asPercentByte({ byte });
  }).join('');

  // a name that is taken has its first byte encoded
  if (NAMES_TAKEN.includes(encoded))
    return `${asPercentByte({ byte: encoded.charCodeAt(0) })}${encoded.slice(1)}`;

  // cut one that is too long
  if (encoded.length <= PATH_SEGMENT_BYTES_MOST) return encoded;
  const tail = `${PATH_SEGMENT_CUT_SIGN}${asFnv64Hex({ text: input.uri })}`;
  return `${encoded.slice(0, PATH_SEGMENT_BYTES_MOST - tail.length)}${tail}`;
};

/**
 * .what = a byte as a uri writes it, `%2F`
 */
const asPercentByte = (input: { byte: number }): string =>
  `%${input.byte.toString(16).toUpperCase().padStart(2, '0')}`;
