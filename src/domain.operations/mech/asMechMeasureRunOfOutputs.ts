/**
 * .what = the way the dispatcher took one priced rule on one payload, read from its trace
 *
 * - `ran`         = the rule's process ran
 * - `deny`        = its line's deny text stood in for the run: exit 2, no process
 * - `fits`        = its line's fits regex missed the payload: skipped, no process
 * - `matcher`     = the rule's manifest matcher missed the payload's tool: skipped
 * - `quarantined` = a marker benched it: skipped
 * - `absent`      = the trace names no rule: no rule of the payload's event
 */
export type MechMeasurePath =
  | 'ran'
  | 'deny'
  | 'fits'
  | 'matcher'
  | 'quarantined'
  | 'absent';

/**
 * .what = one dispatcher run of one payload, as `roles mech measure` reads it
 *
 * .note = `verdict` is read from the exit, as claude reads it: 2 blocks, 0 allows, any other errs
 * .note = `text` is the stderr the brain would read, the dispatcher's own 🪝 lines left out
 * .note = `cpu` is the cpu of the dispatcher and every process it waited, from bash `times`
 * .note = `cpu` and `wall` are durations in whole milliseconds, an `IsoDurationShape`
 */
export interface MechMeasureRun {
  verdict: 'blocked' | 'allowed' | 'errored';
  exit: number;
  text: string;
  path: MechMeasurePath;
  cpu: { milliseconds: number };
  wall: { milliseconds: number };
}

/**
 * .what = the trace phrase of each path, in the dispatcher's own words
 */
const PATH_PHRASES: { path: MechMeasurePath; phrase: string }[] = [
  { path: 'deny', phrase: ' · deny, no process · ' },
  { path: 'fits', phrase: ' · skip, fits ' },
  { path: 'matcher', phrase: ' · skip, matcher ' },
  { path: 'quarantined', phrase: ' · skip, quarantined ' },
  { path: 'ran', phrase: ' · ran ' },
];

/**
 * .what = the cpu of the second line of bash `times`: the user and sys cpu of the waited children
 * .note = 0 where the line is absent or unread: a run with no `times` spent no cpu we can see
 */
const asCpuOfTimesText = (input: {
  timesText: string;
}): { milliseconds: number } => {
  const linesOfTimes = input.timesText.split('\n').filter((one) => one.trim());
  const children = linesOfTimes[1] ?? '';
  const parts = [...children.matchAll(/(\d+)m([\d.]+)s/g)];
  const seconds = parts.reduce(
    (sum, part) => sum + Number(part[1]) * 60 + Number(part[2]),
    0,
  );
  return { milliseconds: Math.round(seconds * 1000) };
};

/**
 * .what = one measure run, from the raw outputs of one dispatcher call
 * .why = the parity and the cost of a priced hook both read this one shape, so the stock run and
 *   the prefiltered run are judged alike
 */
export const asMechMeasureRunOfOutputs = (input: {
  status: number | null;
  stderr: string;
  traceText: string;
  timesText: string;
  wall: { milliseconds: number };
}): MechMeasureRun => {
  const exit = input.status ?? -1;
  const verdict = exit === 2 ? 'blocked' : exit === 0 ? 'allowed' : 'errored';
  const text = input.stderr
    .split('\n')
    .filter((one) => !one.startsWith('🪝 hooks.dispatch'))
    .join('\n')
    .trim();
  const path =
    PATH_PHRASES.find((one) => input.traceText.includes(one.phrase))?.path ??
    'absent';
  return {
    verdict,
    exit,
    text,
    path,
    cpu: asCpuOfTimesText({ timesText: input.timesText }),
    wall: { milliseconds: Math.round(input.wall.milliseconds) },
  };
};
