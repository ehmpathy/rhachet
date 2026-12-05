/**
 * .what = the `keyrack unlock` command a caller re-runs once a human approves its unlock
 * .why = the re-run must repeat the caller's own ask, every flag that shapes it included:
 *        - a dropped `--duration` would hand back a session of the default length, unasked
 *        - a dropped `--org` or `--reach` could unlock a target other than the one that asked
 *        - a dropped `--json` would hand a robot a human tree where it parses a payload
 */
export const asKeyrackUnlockAskRerun = (input: {
  owner: string | null;
  env: string | null;
  key: string | null;
  org: string | null;
  reach: string | null;
  duration: string | null;
  json: boolean;
}): string => {
  const flags = [
    input.owner ? `--owner ${input.owner}` : null,
    input.env ? `--env ${input.env}` : null,
    input.key ? `--key ${input.key}` : null,
    input.org ? `--org ${input.org}` : null,
    input.reach ? `--reach ${input.reach}` : null,
    input.duration ? `--duration ${input.duration}` : null,
    input.json ? '--json' : null,
  ].filter((flag): flag is string => flag !== null);
  return `rhx keyrack unlock ${flags.join(' ')}`.trimEnd();
};
