import { ConstraintError } from 'helpful-errors';

import { getOneTreeElbow } from '@src/utils/getOneTreeElbow';
import { getOneTreeSpine } from '@src/utils/getOneTreeSpine';

import { asMechTripGateOfLine } from './asMechTripGateOfLine';
import type { MechTrip } from './asMechTripsOfLedger';

/**
 * .what = a window of seconds in the unit a mech.yml declares it in: `1h`, `30m`, `90s`
 */
const asWindowWords = (input: { seconds: number }): string => {
  if (input.seconds % 3600 === 0) return `${input.seconds / 3600}h`;
  if (input.seconds % 60 === 0) return `${input.seconds / 60}m`;
  return `${input.seconds}s`;
};

/**
 * .what = renders the onStop hook's notice for each line the sweep just benched
 * .why = a benched hook goes silent, so the stop is where the brain learns which hook stopped,
 *   why, and the one command that lifts it once the cost is cured (case=7 [t1])
 *
 * .note = a safety line is named as kept live: it stays in the dispatcher, yet its cost is over
 * .note = the cure is a lift by trial, so the lift proves the cost is gone before it lands
 */
export const asMechTripHookReadout = (input: {
  invocation: string;
  trips: MechTrip[];
}): string[] => {
  const isOne = input.trips.length === 1;
  const linesTrips = input.trips.flatMap((trip, index) => {
    const position = { index, length: input.trips.length };
    const spine = `   │  ${getOneTreeSpine(position)}`;
    const { line } = trip;
    const gate = asMechTripGateOfLine({ line });
    const status = line.safety
      ? `${ConstraintError.emoji} over its line, a safety hook kept live`
      : 'quarantined';
    return [
      ...(index > 0 ? ['   │  │'] : []),
      `   │  ${getOneTreeElbow(position)} ${line.key} (${status})`,
      `${spine}├─ ${trip.strikes.length} of ${trip.windowRuns} runs in the last ${asWindowWords({ seconds: gate.windowS })} over cpu ${line.cpu ?? '—'} · wall ${line.wall ?? '—'}`,
      `${spine}└─ cure the cost, then lift with rhx roles mech quarantine del --mech ${line.key} --trial ${Math.max(trip.strikes.length, gate.runs)} --mode apply`,
    ];
  });

  return [
    `🪝 ${input.invocation}`,
    `   ├─ ${ConstraintError.emoji} ${ConstraintError.name}: ${input.trips.length} ${isOne ? 'hook' : 'hooks'} over ${isOne ? 'its line' : 'their lines'} in a share of ${isOne ? 'its' : 'their'} runs`,
    ...linesTrips,
    '   │',
    '   └─ a benched hook skips each run until it is lifted; see them all with rhx roles mech quarantine get',
    '',
  ];
};
