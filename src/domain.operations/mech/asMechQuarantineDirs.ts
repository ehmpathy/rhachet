import { join } from 'node:path';

/**
 * .what = the three dirs under a quarantine root: its markers and trial stubs, its strikes, and
 *   its poll baselines
 * .why = one owner of the layout; a list or a census reads these dirs, and the per-key paths
 *   (`asMechQuarantinePaths`) sit inside them
 */
export const asMechQuarantineDirs = (input: {
  quarantineDir: string;
}): { toolsDir: string; strikesDir: string; pollDir: string } => ({
  toolsDir: join(input.quarantineDir, 'tools'),
  strikesDir: join(input.quarantineDir, 'strikes'),
  pollDir: join(input.quarantineDir, 'poll'),
});
