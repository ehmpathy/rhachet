/**
 * .what = drops ansi color escape sequences from a string
 * .why = a raw node error dump carries ansi color codes (e.g. `\u001b[33m`),
 *        which render as garbled `[33m` noise in a snapshot. strip them so the
 *        snapshot stays human-legible (rule.forbid.snapshot-visual-blemishes)
 */
export const stripAnsiCodes = (input: string): string =>
  // eslint-disable-next-line no-control-regex
  input.replace(/\u001b\[[0-9;]*m/g, '');

/**
 * .what = masks the node runtime version line to a stable token
 * .why = a raw node crash dump ends with `Node.js vX.Y.Z`, a per-host value
 *        that would make the snapshot non-deterministic across environments
 */
export const maskNodeVersion = (input: string): string =>
  input.replace(/Node\.js v\d+\.\d+\.\d+/g, 'Node.js $NODE_VERSION');

/**
 * .what = masks the value of the install error's `output` field to a stable token
 *
 * .why  = `metadata.output` carries the package manager's captured log — a live registry
 *   response this repo does not own, with json-escaped ansi codes `stripAnsiCodes` cannot reach
 * .note = the value is masked and the key kept, so the snapshot still pins the field
 */
export const maskInstallOutput = (input: string): string =>
  input.replace(/("output": ")(?:\\.|[^"\\])*(")/g, '$1$OUTPUT_MASKED$2');
