import {
  MECH_BUDGET_KEYS,
  MECH_BUDGET_KEYS_LISTED,
  type MechBudgetKey,
} from '@src/domain.objects/mech/MechBudgetKey';
import type { MechManifestBudget } from '@src/domain.objects/mech/MechManifestBudget';
import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';
import type { MechManifestPlaces } from '@src/domain.objects/mech/MechManifestPlaces';
import type {
  RoleMechManifest,
  RoleMechManifestTrigg,
} from '@src/domain.objects/mech/RoleMechManifest';
import type { RoleTriggKind } from '@src/domain.objects/RoleTrigg';
import { asMechManifestBudgetOfValues } from '@src/domain.operations/mech/manifest/asMechManifestBudgetOfValues';
import { asPlaceOfMechTrigg } from '@src/domain.operations/mech/manifest/asPlaceOfMechTrigg';

import { asMechBudgetLayersCoherent } from './asMechBudgetLayersCoherent';
import { asMechBudgetValues } from './asMechBudgetValues';
import { asMechBudgetValuesWithinWhole } from './asMechBudgetValuesWithinWhole';

const DISK_OF_KEEPER =
  'keepers take no disk limit yet. take the key out, or the `keeper` word';
const BOX_OF_ENTRY =
  "it goes into its keeper's box, which is one for every trigg, so that skill's own budget caps it. write it at the skill";

/**
 * .what = a role's manifest, its mod already over it, with no value that can't be kept, and a fault for
 *   each that was there
 * .why = each part fits its whole within one file (`[i004]`), and a keeper's box is one for every trigg,
 *   so an entry can't cap it
 *
 * .note = what is above a maximum is named here, and lowered as an invocation's limits are chosen
 */
export const asRoleMechManifestCoherent = (input: {
  manifest: RoleMechManifest;
  places: MechManifestPlaces;

  /**
   * .what = the calls, of those its entries make, that lead to a keeper of any role
   */
  invokesOfKeepers: string[];
}): { manifest: RoleMechManifest; faults: MechManifestFault[] } => {
  const { manifest, places } = input;
  const above = {
    sum: asMechBudgetValues({ budget: manifest.budget?.sum ?? null }),
    maximum: asMechBudgetValues({
      budget: manifest.budget?.per?.maximum ?? null,
    }),
  };
  const layers = asMechBudgetLayersCoherent({
    budget: manifest.budget ?? {},
    places,
  });

  // one budget: without the keys it may not have, and each other within its whole
  const asCoherent = (one: {
    budget: MechManifestBudget;
    path: string;
    refused: { key: MechBudgetKey; what: string }[];
  }) => {
    const values = asMechBudgetValues({ budget: one.budget });
    const refused = one.refused.filter(({ key }) => values[key] !== undefined);
    const kept = Object.fromEntries(
      Object.entries(values).filter(
        ([key]) => !refused.some((out) => out.key === key),
      ),
    );
    const within = asMechBudgetValuesWithinWhole({
      path: one.path,
      values: kept,
      places,
      above,
    });
    return {
      budget: asMechManifestBudgetOfValues({
        values: within.values,
        reason: one.budget.reason ?? null,
      }),
      faults: [
        ...refused.flatMap(({ key, what }): MechManifestFault[] => {
          const path = `${one.path}.${key}`;
          return [
            {
              answer: 'ignored',
              file: places[path]?.file ?? '',
              line: places[path]?.line ?? null,
              place: path,
              what,
              binds: 'each other key of it, as written',
              owner: places[path]?.owner ?? 'here',
            },
          ];
        }),
        ...within.faults,
      ],
    };
  };

  // each skill
  const skillsRead = Array.from(
    Object.entries(manifest.skills ?? {}),
    ([name, skill]) => {
      if (!skill.budget) return { name, skill, faults: [] };
      const path = `skills.${name}`;
      const { budget, faults } = asCoherent({
        budget: skill.budget,
        path: `${path}.budget`,
        refused: skill.keeper
          ? asRefusedOf({ wanted: 'skill-alone', what: DISK_OF_KEEPER })
          : [],
      });

      // where a mod says `keeper` of a package's skill, no one here can take the package's key out
      const ownerOfKeeper = places[`${path}.keeper`]?.owner;
      return {
        name,
        skill: { ...skill, budget },
        faults: faults.filter(
          (fault) =>
            fault.what !== DISK_OF_KEEPER ||
            fault.owner === 'here' ||
            ownerOfKeeper !== 'here',
        ),
      };
    },
  );

  // each entry
  const triggFaults: MechManifestFault[] = [];
  const asEntriesCoherent = <TKind extends RoleTriggKind>(
    kind: TKind,
    entries: RoleMechManifestTrigg<TKind>[],
  ): RoleMechManifestTrigg<TKind>[] =>
    Array.from(entries, (entry) => {
      if (!entry.budget) return entry;
      const isOfKeeper = input.invokesOfKeepers.includes(entry.invoke);
      const { budget, faults } = asCoherent({
        budget: entry.budget,
        path: `${asPlaceOfMechTrigg({ kind, source: entry.source, invoke: entry.invoke })}.budget`,
        refused: isOfKeeper
          ? [
              ...asRefusedOf({ wanted: 'skill-alone', what: DISK_OF_KEEPER }),
              ...(isGuard({ kind, entry })
                ? []
                : asRefusedOf({ wanted: 'box', what: BOX_OF_ENTRY })),
            ]
          : [],
      });
      triggFaults.push(...faults);
      return { ...entry, budget };
    });
  const { hook, cron, sock } = manifest.triggs ?? {};
  const triggs = {
    ...(hook && { hook: asEntriesCoherent('hook', hook) }),
    ...(cron && { cron: asEntriesCoherent('cron', cron) }),
    ...(sock && { sock: asEntriesCoherent('sock', sock) }),
  };
  return {
    manifest: {
      ...(manifest.budget && { budget: layers.budget }),
      ...(manifest.skills && {
        skills: Object.fromEntries(
          Array.from(skillsRead, (one) => [one.name, one.skill]),
        ),
      }),
      ...(manifest.triggs && { triggs }),
    },
    faults: [
      ...layers.faults,
      ...skillsRead.flatMap((one) => one.faults),
      ...triggFaults,
    ],
  };
};

/**
 * .what = each key that a skill alone may give, or that binds a box, with why it may not be here
 */
const asRefusedOf = (input: {
  wanted: 'skill-alone' | 'box';
  what: string;
}): { key: MechBudgetKey; what: string }[] =>
  MECH_BUDGET_KEYS_LISTED.flatMap((key) => {
    const { givenBy, caps } = MECH_BUDGET_KEYS[key];
    return givenBy === input.wanted || caps === input.wanted
      ? [{ key, what: input.what }]
      : [];
  });

/**
 * .what = whether an entry may deny a tool call
 * .why = a guard never goes into a box, so its own budget binds it by each key
 */
const isGuard = (input: {
  kind: RoleTriggKind;
  entry: RoleMechManifestTrigg;
}): boolean => {
  const { kind, entry } = input;
  if (kind !== 'hook' || entry.source !== 'hook://brain.onTool') return false;
  const { filter } = entry;
  return !(filter && 'when' in filter && filter.when === 'after');
};
