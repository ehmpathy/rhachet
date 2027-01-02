import type { MechManifestBudget } from '@src/domain.objects/mech/MechManifestBudget';
import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';
import type { MechManifestPlaces } from '@src/domain.objects/mech/MechManifestPlaces';
import type {
  RoleMechManifest,
  RoleMechManifestSkill,
  RoleMechManifestTrigg,
} from '@src/domain.objects/mech/RoleMechManifest';
import {
  ROLE_TRIGG_KINDS,
  type RoleTriggKind,
} from '@src/domain.objects/RoleTrigg';
import { asMechBudgetValues } from '@src/domain.operations/mech/budget/asMechBudgetValues';

import { asMechManifestBudgetOfValues } from './asMechManifestBudgetOfValues';
import { asPlaceOfMechTrigg } from './asPlaceOfMechTrigg';

/**
 * .what = a role's manifest with this repo's mod over it, and a fault for each word a mod may not say
 * .why = no one here can edit a package, so a mod is how a repo changes what its skills may cost, and
 *   says which of them leaves a process on purpose. key by key, so one raised value costs no other
 *
 * .note = a mod finds a trigg by its `source` and `invoke`, and changes its `budget` alone. it adds none:
 *   what runs by itself here is for a role of this repo to say
 */
export const asRoleMechManifestModded = (input: {
  role: { manifest: RoleMechManifest; places: MechManifestPlaces };
  mod: { manifest: RoleMechManifest; places: MechManifestPlaces };
}): {
  manifest: RoleMechManifest;
  places: MechManifestPlaces;
  faults: MechManifestFault[];
} => {
  const { role, mod } = input;

  // the role's layers, each key by the mod where it has one
  const budget = role.manifest.budget ?? {};
  const over = mod.manifest.budget ?? {};
  const layers = {
    sum: asBudgetOver({ under: budget.sum, over: over.sum }),
    default: asBudgetOver({
      under: budget.per?.default,
      over: over.per?.default,
    }),
    maximum: asBudgetOver({
      under: budget.per?.maximum,
      over: over.per?.maximum,
    }),
  };
  const per = {
    ...(layers.default && { default: layers.default }),
    ...(layers.maximum && { maximum: layers.maximum }),
  };
  const layersModded = {
    ...(layers.sum && { sum: layers.sum }),
    ...(Object.keys(per).length && { per }),
  };

  // each skill either of them names
  const skillsOfRole = role.manifest.skills ?? {};
  const skillsOfMod = mod.manifest.skills ?? {};
  const names = [
    ...new Set([...Object.keys(skillsOfRole), ...Object.keys(skillsOfMod)]),
  ];
  const skills = Object.fromEntries(
    Array.from(names, (name) => [
      name,
      asSkillOver({ under: skillsOfRole[name], over: skillsOfMod[name] }),
    ]),
  );

  // each trigg of the role, its budget by the mod where that names it
  const asPlacesOf = (
    kind: RoleTriggKind,
    from: { manifest: RoleMechManifest },
  ): string[] =>
    (from.manifest.triggs?.[kind] ?? []).flatMap((trigg) => [
      asPlaceOfMechTrigg({ kind, ...trigg }),
    ]);
  const asTriggsOver = <TKind extends RoleTriggKind>(
    kind: TKind,
    triggs: RoleMechManifestTrigg<TKind>[],
  ): RoleMechManifestTrigg<TKind>[] =>
    Array.from(triggs, (trigg) => {
      const at = asPlacesOf(kind, mod).indexOf(
        asPlaceOfMechTrigg({ kind, ...trigg }),
      );
      const budgetOfMod = mod.manifest.triggs?.[kind]?.[at]?.budget;
      if (!budgetOfMod) return trigg;
      return {
        ...trigg,
        budget: asBudgetOver({ under: trigg.budget, over: budgetOfMod }),
      };
    });
  const { hook, cron, sock } = role.manifest.triggs ?? {};
  const triggs = {
    ...(hook && { hook: asTriggsOver('hook', hook) }),
    ...(cron && { cron: asTriggsOver('cron', cron) }),
    ...(sock && { sock: asTriggsOver('sock', sock) }),
  };

  // a trigg that the role never wrote
  const placesOfRole = ROLE_TRIGG_KINDS.flatMap((kind) =>
    asPlacesOf(kind, role),
  );
  const faults = ROLE_TRIGG_KINDS.flatMap((kind) =>
    asPlacesOf(kind, mod).flatMap((place): MechManifestFault[] => {
      if (placesOfRole.includes(place)) return [];
      const at = mod.places[place];
      const has =
        placesOfRole.length > 0
          ? `it has ${placesOfRole.join(', ')}`
          : 'it has none';
      return [
        {
          answer: 'ignored',
          file: at?.file ?? '',
          line: at?.line ?? null,
          place,
          what: `the role has no such trigg, and a mod adds none: ${has}. mend its \`source\` or \`invoke\`, or write a new one in the \`mech.yml\` of a role of this repo, as \`.agent/repo=.this/role=any/mech.yml\``,
          binds: "the role's own triggs, as its package has them",
          owner: 'here',
        },
      ];
    }),
  );
  return {
    manifest: {
      ...(Object.keys(layersModded).length && { budget: layersModded }),
      ...(names.length && { skills }),
      ...(role.manifest.triggs && { triggs }),
    },
    places: { ...role.places, ...mod.places },
    faults,
  };
};

const asSkillOver = (input: {
  under: RoleMechManifestSkill | undefined;
  over: RoleMechManifestSkill | undefined;
}): RoleMechManifestSkill => {
  const keeper = input.over?.keeper ?? input.under?.keeper;
  const budget = asBudgetOver({
    under: input.under?.budget,
    over: input.over?.budget,
  });
  return { ...(keeper && { keeper }), ...(budget && { budget }) };
};

/**
 * .what = one budget over another, key by key; undefined where neither has a word
 */
const asBudgetOver = (input: {
  under: MechManifestBudget | undefined;
  over: MechManifestBudget | undefined;
}): MechManifestBudget | undefined => {
  const { under, over } = input;
  if (!under || !over) return over ?? under;
  const valuesOver = Object.fromEntries(
    Object.entries(asMechBudgetValues({ budget: over })).filter(
      ([, value]) => value !== undefined,
    ),
  );
  return asMechManifestBudgetOfValues({
    values: { ...asMechBudgetValues({ budget: under }), ...valuesOver },
    reason: over.reason ?? under.reason ?? null,
  });
};
