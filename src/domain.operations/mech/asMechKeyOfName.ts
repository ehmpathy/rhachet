import type { MechQuarantineMarker } from '@src/domain.objects/MechQuarantineMarker';

import type { MechRecordLine } from './asMechRecordLines';

/**
 * .what = what a `--mech` name names: one key, several, or none
 */
export type MechKeyOfName =
  | { kind: 'found'; key: string }
  | { kind: 'ambiguous'; keys: string[] }
  | { kind: 'unknown' };

/**
 * .what = the key a `--mech` name names: a full key, a line name, or a marker's key or line name
 * .why = an operator types the short name they see in mech.yml; the verbs act on the full key,
 *   the name of the marker file and of the ledger entries
 *
 * .note = `unknown` where no line and no marker knows the name: its quarantine status is unknown,
 *   so the caller refuses, never answers it as free
 * .note = `ambiguous` where a short name is the line name of two or more keys (two roles that
 *   share it): the caller refuses and lists each full key, so a lift never acts on the wrong role
 * .note = a full key always names itself alone
 */
export const asMechKeyOfName = (input: {
  name: string;
  lines: MechRecordLine[];
  markers: MechQuarantineMarker[];
}): MechKeyOfName => {
  const keysAll = [
    ...input.lines.map((line) => line.key),
    ...input.markers.map((marker) => marker.key),
  ];
  if (keysAll.includes(input.name)) return { kind: 'found', key: input.name };
  const keysOfName = [
    ...new Set([
      ...input.lines
        .filter((line) => line.lineName === input.name)
        .map((line) => line.key),
      ...input.markers
        .filter((marker) => marker.lineName === input.name)
        .map((marker) => marker.key),
    ]),
  ];
  const [keyOnly] = keysOfName;
  if (keysOfName.length === 1 && keyOnly)
    return { kind: 'found', key: keyOnly };
  if (keysOfName.length > 1) return { kind: 'ambiguous', keys: keysOfName };
  return { kind: 'unknown' };
};
