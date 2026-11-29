import type { MechRecordLine } from './asMechRecordLines';

/**
 * .what = the gate a line trips at: `runs` strikes in `windowS`, and a share of the window's runs
 * .note = the nheuron defaults (#860): 3 strikes in 1h, at 5% of the runs or more. the noise tails
 *   it measured sat at 0.4-1.9%; the hooks truly over, at 7% and above
 * .note = `runs` and `windowS` are the stock gate; a line's declared `breach:` overrides both
 */
const MECH_TRIP_GATE = { runs: 3, windowS: 3600, sharePct: 5 };

/**
 * .what = the gate one line trips at: its declared breach, else the stock gate
 */
export const asMechTripGateOfLine = (input: {
  line: MechRecordLine;
}): { runs: number; windowS: number; sharePct: number } => ({
  runs: input.line.breach?.runs ?? MECH_TRIP_GATE.runs,
  windowS: input.line.breach?.windowS ?? MECH_TRIP_GATE.windowS,
  sharePct: MECH_TRIP_GATE.sharePct,
});
