import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { asMechTripGateOfLine, type MechTrip } from './asMechTripsOfLedger';

/**
 * .what = whether a line was released by trial within one window of now
 * .why = a line that re-trips that soon was not cured by the trial, so its next marker refuses one
 * .note = the stub reads `at: <epoch>` and `window_s: <seconds>`; an absent or torn stub is false
 */
const isReleasedByTrialWithin = (input: {
  stubPath: string;
  nowS: number;
}): boolean => {
  if (!existsSync(input.stubPath)) return false;
  const text = readFileSync(input.stubPath, 'utf-8');
  const at = Number(/^at: (\d+)$/m.exec(text)?.[1] ?? Number.NaN);
  const windowS = Number(/^window_s: (\d+)$/m.exec(text)?.[1] ?? Number.NaN);
  if (!Number.isFinite(at) || !Number.isFinite(windowS)) return false;
  return input.nowS - at <= windowS;
};

/**
 * .what = the role slug of an author `repo=<repo>/role=<role>`
 */
const asRoleOfAuthor = (input: { author: string }): string =>
  /role=([^/]+)/.exec(input.author)?.[1] ?? '';

/**
 * .what = findsert the quarantine marker of one tripped line, with its strikes as the receipt
 * .why = the marker is what the dispatcher reads to bench the line (a safety line stays live); the
 *   body is the receipt `roles mech quarantine get` prints
 *
 * .note = findsert: a marker present is kept as it is, so a second sweep never rewrites a receipt
 * .note = the body has the shape the nheuron trip writes, so its readers read it too:
 *   `{tool, role, kind, key, safety, line, breach: {runs, window_s, over[], share_pct, window_runs},
 *   trips, at}`
 * .note = written by tmp + rename, so a reader never sees half a marker
 */
export const genMechQuarantineMarker = (input: {
  quarantineDir: string;
  trip: MechTrip;
  kind: 'hook' | 'cron' | 'daemon';
  nowS: number;
}): { isNew: boolean } => {
  const toolsDir = join(input.quarantineDir, 'tools');
  const markerPath = join(toolsDir, `${input.trip.line.key}.json`);
  if (existsSync(markerPath)) return { isNew: false };

  // a re-trip inside one window of a release by trial: no second trial may lift it
  const { line } = input.trip;
  const isTrialRefused = isReleasedByTrialWithin({
    stubPath: join(toolsDir, `${line.key}.released`),
    nowS: input.nowS,
  });

  // the receipt: each strike, and the share it came to
  const gate = asMechTripGateOfLine({ line });
  const body = {
    tool: line.lineName,
    role: asRoleOfAuthor({ author: line.author }),
    kind: input.kind,
    key: line.key,
    safety: line.safety,
    line: { 'cost.pute': line.cpu, 'cost.time': line.wall },
    breach: {
      runs: gate.runs,
      window_s: gate.windowS,
      over: input.trip.strikes.map((strike) => ({
        at: Math.floor(Date.parse(strike.entry.at) / 1000),
        why: strike.why,
        wall: strike.entry.wall,
        cpu: strike.entry.cpu,
        load1: strike.entry.load1,
      })),
      share_pct: gate.sharePct,
      window_runs: input.trip.windowRuns,
    },
    trips: isTrialRefused ? 2 : 1,
    ...(isTrialRefused && { trial: 'refused' }),
    at: input.nowS,
  };

  // the marker, whole or not at all
  mkdirSync(toolsDir, { recursive: true });
  const markerTemp = join(toolsDir, `.${line.key}.json.tmp.${process.pid}`);
  writeFileSync(markerTemp, `${JSON.stringify(body)}\n`);
  renameSync(markerTemp, markerPath);
  return { isNew: true };
};
