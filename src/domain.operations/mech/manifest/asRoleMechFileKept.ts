import type { MechFileRead } from '@src/domain.objects/mech/MechFileRead';
import type { MechManifestPlaces } from '@src/domain.objects/mech/MechManifestPlaces';
import type { RoleMechManifest } from '@src/domain.objects/mech/RoleMechManifest';

/**
 * .what = what one file of a role says, with what a fault hides of it as it last was
 * .why = a slip in a file never takes a guard, a keeper, or a budget away (F230): what it had before
 *   stays till the slip is mended
 *
 * .note = hidden whole → all that it last had
 * .note = hidden in part → each skill and each entry it has now, and each it had before and shows no
 *   more, since no one can tell which of them the slip was in
 * .note = a word it last had has no place, for its line is of another text
 */
export const asRoleMechFileKept = (input: {
  now: MechFileRead<RoleMechManifest>;

  /**
   * .what = what the file said as it was last whole; null where it never was, here
   */
  last: RoleMechManifest | null;
}): { manifest: RoleMechManifest; places: MechManifestPlaces } => {
  const { now, last } = input;
  if (now.lost === 'none' || last === null) return now;
  if (now.lost === 'whole') return { manifest: last, places: {} };

  // its layers, where the slip hid the whole group
  const budget = now.manifest.budget ?? last.budget;

  // each skill, and each `keeper`
  const skillsNow = now.manifest.skills ?? {};
  const skills = {
    ...last.skills,
    ...Object.fromEntries(
      Array.from(Object.entries(skillsNow), ([name, skill]) => {
        const keeper = skill.keeper ?? last.skills?.[name]?.keeper;
        return [name, { ...skill, ...(keeper && { keeper }) }];
      }),
    ),
  };

  // each entry
  const isShown = (entry: { source: string; invoke: string }): boolean =>
    Object.values(now.manifest.triggs ?? {}).some((entries) =>
      entries.some(
        (one) => one.source === entry.source && one.invoke === entry.invoke,
      ),
    );
  const asEntries = <TEntry extends { source: string; invoke: string }>(both: {
    now: TEntry[] | undefined;
    last: TEntry[] | undefined;
  }): TEntry[] => [
    ...(both.now ?? []),
    ...(both.last ?? []).filter((entry) => !isShown(entry)),
  ];
  const { triggs } = now.manifest;
  return {
    manifest: {
      ...(budget && { budget }),
      ...(Object.keys(skills).length && { skills }),
      triggs: {
        hook: asEntries({ now: triggs?.hook, last: last.triggs?.hook }),
        cron: asEntries({ now: triggs?.cron, last: last.triggs?.cron }),
        sock: asEntries({ now: triggs?.sock, last: last.triggs?.sock }),
      },
    },
    places: now.places,
  };
};
