import type { MechQuarantineMarker } from '@src/domain.objects/MechQuarantineMarker';

import type { MechRecordLine } from './asMechRecordLines';

/**
 * .what = the key a `--mech` name names: a full key, a line name, or a marker's key or line name
 * .why = an operator types the short name they see in mech.yml; the verbs act on the full key,
 *   the name of the marker file and of the ledger entries
 *
 * .note = null where no line and no marker knows the name: its quarantine status is unknown, so
 *   the caller refuses, never answers it as free
 * .note = a line name two roles share casts to the first line's key, in record order
 */
export const asMechKeyOfName = (input: {
  name: string;
  lines: MechRecordLine[];
  markers: MechQuarantineMarker[];
}): string | null => {
  const lineFound =
    input.lines.find((line) => line.key === input.name) ??
    input.lines.find((line) => line.lineName === input.name);
  if (lineFound) return lineFound.key;
  const markerFound =
    input.markers.find((marker) => marker.key === input.name) ??
    input.markers.find((marker) => marker.lineName === input.name);
  return markerFound?.key ?? null;
};
