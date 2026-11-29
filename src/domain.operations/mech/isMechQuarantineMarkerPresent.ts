import { existsSync } from 'node:fs';
import { asMechQuarantinePaths } from './asMechQuarantinePaths';

/**
 * .what = whether a quarantine marker stands for a key
 * .why = one test of marker presence; `isMechLineBenched` adds the safety rule over it, and a
 *   reader that needs the bare receipt (a census, a trip that skips a line already marked) reads it
 *   here
 */
export const isMechQuarantineMarkerPresent = (input: {
  quarantineDir: string;
  key: string;
}): boolean =>
  existsSync(
    asMechQuarantinePaths({
      quarantineDir: input.quarantineDir,
      key: input.key,
    }).markerPath,
  );
