import { asPathSegmentOfUri } from './asPathSegmentOfUri';

/**
 * .what = the uri a path segment was made of, or null where it can't be told
 * .why = a report reads names off the disk, and must never print one that was cut as if it were whole
 *
 * .note = null for a cut one, and for a name that asPathSegmentOfUri would never write
 */
export const asUriOfPathSegment = (input: {
  segment: string;
}): string | null => {
  const uri = asDecodedOrNull({ text: input.segment });
  if (!uri) return null;
  return asPathSegmentOfUri({ uri }) === input.segment ? uri : null;
};

/**
 * .what = a percent-encoded text, decoded, or null where it is none
 */
const asDecodedOrNull = (input: { text: string }): string | null => {
  try {
    return decodeURIComponent(input.text);
  } catch (error) {
    if (error instanceof URIError) return null;
    throw error;
  }
};
