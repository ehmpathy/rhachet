import type { MechQuarantineMarker } from '@src/domain.objects/MechQuarantineMarker';

import type { MechRecordLine } from './asMechRecordLines';

/**
 * .what = the receipt of one marker: what benched it, and since when
 */
const asReceiptOfMarker = (input: { marker: MechQuarantineMarker }): string => {
  const { marker } = input;
  const over =
    marker.windowRuns !== null && marker.sharePct !== null
      ? `${marker.strikes} of ${marker.windowRuns} runs over its line (${marker.sharePct}%)`
      : `${marker.strikes} runs over its line`;
  const since = marker.at ? ` · since ${marker.at}` : '';
  const safety = marker.safety ? ' · a safety line, kept live' : '';
  const refused = marker.trialRefused
    ? ' · trial refused, a plain del lifts it'
    : '';
  return `kind ${marker.kind} · ${over}${since}${safety}${refused}`;
};

/**
 * .what = one bound of a line, in ms, or a dash where the line declares none
 */
const asBoundText = (input: { bound: number | null }): string =>
  input.bound === null ? '—' : String(input.bound);

/**
 * .what = the readout of `roles mech quarantine get`
 * .why = answers "which hook is benched, why, and how do i lift it?" in one read (case=7 [t0])
 *
 * .note = the header echoes the name as typed; the body names its full key
 * .note = the empty line `no mech quarantined` is one form on every path
 * .note = the `lines` branch names every priced line and its bounds; a `--mech` that names a marked
 *   line shows the marker alone, since the marker is the whole answer
 */
export const asMechQuarantineReportLines = (input: {
  markers: MechQuarantineMarker[];
  lines: MechRecordLine[];
  mech: { typed: string; key: string } | null;
}): string[] => {
  const header = `🪝 roles mech quarantine get${input.mech ? ` --mech ${input.mech.typed}` : ''}`;
  const markers = input.markers.filter(
    (marker) => input.mech === null || marker.key === input.mech.key,
  );
  const lines = input.lines.filter(
    (line) => input.mech === null || line.key === input.mech.key,
  );
  const isLinesShown = !(input.mech !== null && markers.length > 0);
  const keysBenched = new Set(input.markers.map((marker) => marker.key));

  // the quarantined branch, or the empty line
  const markerBranch = ((): string[] => {
    const lead = isLinesShown ? '├─' : '└─';
    const pipe = isLinesShown ? '│' : ' ';
    if (markers.length === 0) return [`   ${lead} no mech quarantined`];
    return [
      `   ${lead} quarantined`,
      ...markers.flatMap((marker, index) => {
        const isLast = index === markers.length - 1;
        const branch = isLast ? '└─' : '├─';
        const under = isLast ? ' ' : '│';
        return [
          `   ${pipe}  ${branch} ${marker.key}`,
          `   ${pipe}  ${under}  ├─ ${asReceiptOfMarker({ marker })}`,
          `   ${pipe}  ${under}  └─ lift with rhx roles mech quarantine del --mech ${marker.key}`,
        ];
      }),
    ];
  })();

  // the lines branch
  const linesBranch = ((): string[] => {
    if (!isLinesShown) return [];
    if (lines.length === 0)
      return ['   └─ lines', '      └─ no priced line in the compiled record'];
    return [
      '   └─ lines',
      ...lines.map((line, index) => {
        const branch = index === lines.length - 1 ? '└─' : '├─';
        const benched = keysBenched.has(line.key) ? ' · quarantined' : '';
        return `      ${branch} ${line.key} · cpu ${asBoundText({ bound: line.cpu })} · wall ${asBoundText({ bound: line.wall })}${benched}`;
      }),
    ];
  })();

  return [header, ...markerBranch, ...linesBranch];
};
