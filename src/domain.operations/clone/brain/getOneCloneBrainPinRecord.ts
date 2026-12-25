import { asIsoTimeStamp, isIsoTimeStamp } from 'iso-time';

import { CloneBrainPin } from '@src/domain.objects/CloneBrainPin';
import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';

import { getCloneBrainPinPath } from './getCloneBrainPinPath';

/**
 * .what = what a clone's brain.pin.json has: no file, a whole pin, or a corrupt record
 * .why = most readers must fail loud on a corrupt record, but `unpin` must clear it and a
 *   courtesy notice must not abort a spawn; one read names all three, each reader decides
 */
export type CloneBrainPinRecord =
  | { status: 'absent' }
  | { status: 'pinned'; pin: CloneBrainPin }
  | { status: 'corrupt'; why: string; parsed: unknown };

/**
 * .what = parse raw text as json, or null when it is not json
 * .why = bad json is one corrupt kind; the caller names it, so no error escapes here
 */
const asJsonOrNull = (input: { raw: string }): { value: unknown } | null => {
  try {
    return { value: JSON.parse(input.raw) };
  } catch (error) {
    // only bad text is the corrupt kind named above; any other fault surfaces
    if (!(error instanceof SyntaxError)) throw error;
    return null;
  }
};

/**
 * .what = whether a parsed value is an object with every pin field as a string
 * .why = `null`, an array, or a number parse as json too; only a whole record is a pin
 */
const isPinParsedComplete = (
  parsed: unknown,
): parsed is Record<'choice' | 'since' | 'by', string> =>
  typeof parsed === 'object' &&
  parsed !== null &&
  (['choice', 'since', 'by'] as const).every(
    (field) => typeof Reflect.get(parsed, field) === 'string',
  );

/**
 * .what = read one clone's brain.pin.json as a record: absent, pinned, or corrupt
 * .why = the one parse of the pin file; `getOneCloneBrainPin` throws on corrupt, while
 *   `unpin` and the rebind notice tolerate it
 *
 * .note = only an absent file reads as `absent`; every other fs fault surfaces
 */
export const getOneCloneBrainPinRecord = (input: {
  clone: CloneOndisk;
}): CloneBrainPinRecord => {
  // read the raw text; no file means no pin
  const raw = getFileContentOrNull({
    path: getCloneBrainPinPath({ clone: input.clone }),
  });
  if (raw === null) return { status: 'absent' };

  // parse it; bad json is corrupt
  const json = asJsonOrNull({ raw });
  if (json === null)
    return { status: 'corrupt', why: 'bad json', parsed: null };

  // every field must be present as a string; else corrupt
  if (!isPinParsedComplete(json.value))
    return {
      status: 'corrupt',
      why: 'a required field is absent',
      parsed: json.value,
    };

  // `since` must be an iso timestamp; a hand-edit or a foreign writer is corrupt, not a throw
  if (!isIsoTimeStamp(json.value.since))
    return {
      status: 'corrupt',
      why: 'since is not an iso timestamp',
      parsed: json.value,
    };

  return {
    status: 'pinned',
    pin: new CloneBrainPin({
      choice: json.value.choice,
      since: asIsoTimeStamp(json.value.since),
      by: json.value.by,
    }),
  };
};
