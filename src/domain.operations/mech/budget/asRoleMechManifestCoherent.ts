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
const BOX_OF_TRIGG =
  "it goes into its keeper's box, which is one for every trigg, so that skill's own budget limits it. write it at the skill";

/**
 * .what = a role's manifest, its mod already over it, with no value that can't be kept, and a fault for
 *   each that was there
 * .why = each part fits its whole within one file (`[i004]`), and a keeper's box is one for every trigg,
 *   so a trigg can't limit it
 *
 * .note = what is above a maximum is named here, and lowered as an invocation's limits are chosen
 */
export const asRoleMechManifestCoherent = (input: {
  manifest: RoleMechManifest;
  places: MechManifestPlaces;

  /**
   * .what = the calls, of those its triggs make, that lead to a keeper of any role, and who said `keeper`
   */
  callsOfKeepers: { invoke: string; saidBy: MechManifestFault['owner'] }[];
}): {
  manifest: RoleMechManifest;
  faults: MechManifestFault[];

  /**
   * .what = each disk key that a package gave a skill, and that this repo's `keeper` took out
   */
  disksUnkept: { name: string; key: MechBudgetKey }[];
} => {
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

    /** who said that it is a keeper's, which is why a key is refused; null where it is none's */
    keeperBy: MechManifestFault['owner'] | null;
  }) => {
    const values = asMechBudgetValues({ budget: one.budget });
    const refused = one.refused.filter(({ key }) => values[key] !== undefined);

    // where this repo said `keeper`, no one here can take a package's key out, so it is no fault
    const told = refused.filter(
      ({ key }) =>
        one.keeperBy !== 'here' ||
        places[`${one.path}.${key}`]?.owner !== 'package',
    );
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
      untold: refused.filter((out) => !told.includes(out)),
      faults: [
        ...told.flatMap(({ key, what }): MechManifestFault[] => {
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
      if (!skill.budget) return { name, skill, faults: [], untold: [] };
      const path = `skills.${name}`;
      const { budget, faults, untold } = asCoherent({
        budget: skill.budget,
        path: `${path}.budget`,
        refused: skill.keeper
          ? asRefusedOf({ wanted: 'skill-alone', what: DISK_OF_KEEPER })
          : [],
        keeperBy: skill.keeper
          ? (places[`${path}.keeper`]?.owner ?? 'here')
          : null,
      });
      return { name, skill: { ...skill, budget }, faults, untold };
    },
  );

  // each trigg
  const triggFaults: MechManifestFault[] = [];
  const asTriggsCoherent = <TKind extends RoleTriggKind>(
    kind: TKind,
    triggs: RoleMechManifestTrigg<TKind>[],
  ): RoleMechManifestTrigg<TKind>[] =>
    Array.from(triggs, (trigg) => {
      if (!trigg.budget) return trigg;
      const ofKeeper = input.callsOfKeepers.find(
        ({ invoke }) => invoke === trigg.invoke,
      );
      const { budget, faults } = asCoherent({
        budget: trigg.budget,
        path: `${asPlaceOfMechTrigg({ kind, source: trigg.source, invoke: trigg.invoke })}.budget`,
        keeperBy: ofKeeper?.saidBy ?? null,
        refused: ofKeeper
          ? [
              ...asRefusedOf({ wanted: 'skill-alone', what: DISK_OF_KEEPER }),
              ...(isGuard({ kind, trigg })
                ? []
                : asRefusedOf({ wanted: 'box', what: BOX_OF_TRIGG })),
            ]
          : [],
      });
      triggFaults.push(...faults);
      return { ...trigg, budget };
    });
  const { hook, cron, sock } = manifest.triggs ?? {};
  const triggs = {
    ...(hook && { hook: asTriggsCoherent('hook', hook) }),
    ...(cron && { cron: asTriggsCoherent('cron', cron) }),
    ...(sock && { sock: asTriggsCoherent('sock', sock) }),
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
    disksUnkept: skillsRead.flatMap(({ name, untold }) =>
      untold.flatMap(({ key }) => [{ name, key }]),
    ),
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
    const { givenBy, binds } = MECH_BUDGET_KEYS[key];
    return givenBy === input.wanted || binds === input.wanted
      ? [{ key, what: input.what }]
      : [];
  });

/**
 * .what = whether a trigg may deny a tool call
 * .why = a guard never goes into a box, so its own budget limits it by each key
 */
const isGuard = (input: {
  kind: RoleTriggKind;
  trigg: RoleMechManifestTrigg;
}): boolean => {
  const { kind, trigg } = input;
  if (kind !== 'hook' || trigg.source !== 'hook://brain.onTool') return false;
  const { filter } = trigg;
  return !(filter && 'when' in filter && filter.when === 'after');
};
