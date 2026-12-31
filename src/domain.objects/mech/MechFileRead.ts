import type { MechManifestFault } from './MechManifestFault';
import type { MechManifestPlaces } from './MechManifestPlaces';
import type { RepoMechManifest } from './RepoMechManifest';
import type { RoleMechManifest } from './RoleMechManifest';

/**
 * .what = one manifest file as it is now: its text, what is sound in it, and each fault
 * .why = what a fault costs is decided by how much of the file it hides, so that is said beside it
 */
export interface MechFileRead<
  TManifest extends RoleMechManifest | RepoMechManifest,
> {
  /**
   * .what = where it is, from the root of this repo
   */
  file: string;

  /**
   * .what = its words; null where it can't be read at all
   */
  text: string | null;
  manifest: TManifest;
  places: MechManifestPlaces;
  faults: MechManifestFault[];
  lost: MechFileLost;
}

/**
 * .what = how much of a file its faults hide
 *
 * .note = `whole`: it won't parse, or can't be read
 * .note = `part`: an entry, a group, or a `keeper` was skipped, and no one can tell which it was
 * .note = `none`: each fault is of one value, and that value alone has no limit
 */
export type MechFileLost = 'whole' | 'part' | 'none';
