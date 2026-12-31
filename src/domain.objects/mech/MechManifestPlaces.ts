import type { MechManifestFault } from './MechManifestFault';

/**
 * .what = where each word of a manifest was written, by its path in it
 * .why = some mistakes show only once two values are side by side, a mod's and its role's among them.
 *   the fault then still names the very line to mend
 *
 * .note = a path is as `skills.git.repo.test.budget.time.wall`. a maximum is always under
 *   `budget.per.maximum`, and `place` has the short form where its author wrote that
 */
export type MechManifestPlaces = Record<
  string,
  Pick<MechManifestFault, 'file' | 'line' | 'place' | 'owner'>
>;
