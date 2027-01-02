import type { MechFileRead } from '@src/domain.objects/mech/MechFileRead';
import type { MechManifestPlaces } from '@src/domain.objects/mech/MechManifestPlaces';
import type {
  RepoMechManifest,
  RepoMechManifestTrigg,
} from '@src/domain.objects/mech/RepoMechManifest';

/**
 * .what = what the repo's file says, with what a fault hides of it as it last was
 * .why = else a slip in a storm would lift every limit of the repo at once (F296, F297)
 *
 * .note = the same rule as a role's file has, by `asRoleMechFileKept`
 */
export const asRepoMechFileKept = (input: {
  now: MechFileRead<RepoMechManifest>;
  last: RepoMechManifest | null;
}): { manifest: RepoMechManifest; places: MechManifestPlaces } => {
  const { now, last } = input;
  if (now.lost === 'none' || last === null) return now;
  if (now.lost === 'whole') return { manifest: last, places: {} };
  const budget = now.manifest.budget ?? last.budget;
  const asTriggs = (both: {
    now: RepoMechManifestTrigg[] | undefined;
    last: RepoMechManifestTrigg[] | undefined;
  }): RepoMechManifestTrigg[] => [
    ...(both.now ?? []),
    ...(both.last ?? []).filter(
      (trigg) => !both.now?.some((one) => one.source === trigg.source),
    ),
  ];
  const { triggs } = now.manifest;
  return {
    manifest: {
      ...(budget && { budget }),
      triggs: {
        hook: asTriggs({ now: triggs?.hook, last: last.triggs?.hook }),
        cron: asTriggs({ now: triggs?.cron, last: last.triggs?.cron }),
        sock: asTriggs({ now: triggs?.sock, last: last.triggs?.sock }),
      },
    },
    places: now.places,
  };
};
