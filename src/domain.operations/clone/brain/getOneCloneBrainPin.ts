import { MalfunctionError } from 'helpful-errors';
import { asIsoTimeStamp } from 'iso-time';

import { CloneBrainPin } from '@src/domain.objects/CloneBrainPin';
import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';
import { isErrnoEnoent } from '@src/infra/filesystem/isErrnoEnoent';

import { readFileSync } from 'node:fs';
import { asCloneAddressCanonical } from '../asCloneAddressCanonical';
import { getCloneBrainPinPath } from './getCloneBrainPinPath';

/**
 * .what = read the raw pin file, or null when it is absent
 * .why = an absent file is the one benign fault: the clone is not pinned. every other
 *   read fault is rethrown
 */
const getPinRaw = (input: { pinPath: string }): string | null => {
  try {
    return readFileSync(input.pinPath, 'utf8');
  } catch (error) {
    if (isErrnoEnoent(error)) return null;
    throw error;
  }
};

/**
 * .what = parse the raw pin file, or fail loud on bad json
 * .why = a corrupt pin must never read as "not pinned"
 */
const asPinParsed = (input: {
  raw: string;
  pinPath: string;
  hint: string;
}): Partial<Record<keyof CloneBrainPin, unknown>> => {
  try {
    return JSON.parse(input.raw);
  } catch (error) {
    return MalfunctionError.throw('clone brain.pin.json holds bad json', {
      pinPath: input.pinPath,
      hint: input.hint,
      cause: error instanceof Error ? error : undefined,
    });
  }
};

/**
 * .what = whether a parsed pin record has every field as a string
 * .why = names the completeness check, so the read below says what it decides
 */
const isPinParsedComplete = (input: {
  parsed: Partial<Record<keyof CloneBrainPin, unknown>>;
}): input is { parsed: Record<'choice' | 'since' | 'by', string> } =>
  (['choice', 'since', 'by'] as const).every(
    (field) => typeof input.parsed[field] === 'string',
  );

/**
 * .what = read one clone's brain pin, or null when the clone is not pinned
 * .why = the say guard, `clone brain get|set|unpin`, and a rebind all ask the same
 *   question — is this seat pinned, and to what — so one read owns the parse
 *
 * .note = an absent file → null. bad json or an absent field → MalfunctionError, since a
 *   corrupt pin must never read as "not pinned"; the hint names the unpin that clears it
 */
export const getOneCloneBrainPin = (input: {
  clone: CloneOndisk;
}): CloneBrainPin | null => {
  const pinPath = getCloneBrainPinPath({ clone: input.clone });
  const hint = `lift the pin to clear it: rhx clone brain unpin --clone ${asCloneAddressCanonical(input.clone)}`;

  // read the raw record; an absent file means no pin
  const raw = getPinRaw({ pinPath });
  if (raw === null) return null;

  // parse the record; each field must be present
  const record = { parsed: asPinParsed({ raw, pinPath, hint }) };
  if (!isPinParsedComplete(record))
    return MalfunctionError.throw(
      'clone brain.pin.json lacks a required field',
      { pinPath, parsed: record.parsed, hint },
    );

  return new CloneBrainPin({
    choice: record.parsed.choice,
    since: asIsoTimeStamp(record.parsed.since),
    by: record.parsed.by,
  });
};
