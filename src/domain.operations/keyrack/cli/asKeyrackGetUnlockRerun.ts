/**
 * .what = the `keyrack get --unlock` command a caller re-runs once a human approves its unlock
 * .why = an unlock inside `get --unlock` may halt for a human (an sso code to approve). a plain
 *        `keyrack unlock` hint would unlock the key but never print the value the caller asked
 *        for, so the hint repeats the caller's own `get`, payload flags included
 */
export const asKeyrackGetUnlockRerun = (input: {
  key: string | null;
  env: string | null;
  owner: string | null;
  reach: string | null;
  output: 'vibes' | 'value' | 'json';
}): string => {
  const selector = input.key ? `--key ${input.key}` : '--for repo';
  const flags = [
    selector,
    input.env ? `--env ${input.env}` : null,
    input.owner ? `--owner ${input.owner}` : null,
    input.reach ? `--reach ${input.reach}` : null,
    '--unlock',
    input.output === 'vibes' ? null : `--output ${input.output}`,
  ].filter((flag): flag is string => flag !== null);
  return `rhx keyrack get ${flags.join(' ')}`;
};
