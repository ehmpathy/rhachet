import { type IsoDuration, toMilliseconds } from 'iso-time';

/**
 * .what = the line a re-run shows while it waits out the interval aws set, before its one ask
 * .why = a wait of seconds with no line reads as a hang (rule.require.status-feedback)
 */
export const asAwsSsoDeviceAskWaitLine = (input: {
  wait: IsoDuration;
  indent: string;
}): string => {
  const seconds = Math.max(1, Math.ceil(toMilliseconds(input.wait) / 1000));
  return `${input.indent}├─ ⏳ asks aws again in ${seconds}s, at the pace aws set`;
};
