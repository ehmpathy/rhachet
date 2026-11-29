import { isMechQuarantineMarkerPresent } from './isMechQuarantineMarkerPresent';

/**
 * .what = whether a line is benched: a marker stands for it, and it is no safety line
 * .why = the one test of the invariant "a safety line stays live" for every ts path (the poll, the
 *   strike, the run judge); a safety line over its line keeps its marker as a receipt, yet runs
 *
 * .note = the dispatcher makes the same test in bash (`bin/hooks.dispatch.sh`), for hooks
 */
export const isMechLineBenched = (input: {
  line: { key: string; safety: boolean };
  quarantineDir: string;
}): boolean =>
  !input.line.safety &&
  isMechQuarantineMarkerPresent({
    quarantineDir: input.quarantineDir,
    key: input.line.key,
  });
