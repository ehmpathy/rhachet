import type { IsoTimeStamp } from 'iso-time';

/**
 * .what = decide whether the token file was written at or after a moment
 * .why = a login that vanished from its slot was redeemed by a peer only if the token it wrote
 *        is newer than this run; an older token is a prior session's, never this approval
 *
 * .note = `writtenAt` is null when no token file exists
 */
export const isAwsSsoTokenWrittenSince = (input: {
  writtenAt: IsoTimeStamp | null;
  since: IsoTimeStamp;
}): boolean =>
  input.writtenAt !== null &&
  new Date(input.writtenAt).getTime() >= new Date(input.since).getTime();
