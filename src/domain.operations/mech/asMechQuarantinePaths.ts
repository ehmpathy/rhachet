import { join } from 'node:path';
import { asMechQuarantineDirs } from './asMechQuarantineDirs';

/**
 * .what = the paths of one line under a quarantine root: its marker, its trial stub, its strikes,
 *   and its poll baseline
 * .why = one owner of the layout; the dispatcher (`bin/hooks.dispatch.sh`) reads the same
 *   `tools/<key>.json`, so a second hand-built copy in ts is a second place to drift
 *
 * .note = `toolsDir`, `strikesDir` and `pollDir` are the dirs a census or a list reads
 */
export const asMechQuarantinePaths = (input: {
  quarantineDir: string;
  key: string;
}): {
  toolsDir: string;
  strikesDir: string;
  pollDir: string;
  markerPath: string;
  stubPath: string;
  strikesPath: string;
  baselinePath: string;
} => {
  const { toolsDir, strikesDir, pollDir } = asMechQuarantineDirs({
    quarantineDir: input.quarantineDir,
  });
  return {
    toolsDir,
    strikesDir,
    pollDir,
    markerPath: join(toolsDir, `${input.key}.json`),
    stubPath: join(toolsDir, `${input.key}.released`),
    strikesPath: join(strikesDir, `${input.key}.tsv`),
    baselinePath: join(pollDir, input.key),
  };
};
