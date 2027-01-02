import type { MechManifestBudgetLayers } from '@src/domain.objects/mech/MechManifestBudget';
import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';
import type { RoleMechManifestSkill } from '@src/domain.objects/mech/RoleMechManifest';
import {
  ROLE_TRIGG_KINDS,
  type RoleTriggKind,
} from '@src/domain.objects/RoleTrigg';

/**
 * .what = the parts that a role's file and the repo's have in common
 */
interface MechWords {
  budget?: MechManifestBudgetLayers;
  skills?: Record<string, RoleMechManifestSkill>;
  triggs?: Partial<Record<RoleTriggKind, unknown[]>>;
}

/**
 * .what = the faults of one file, each that hides a part of it told with what binds in its place
 * .why = a parser sees one text, so it can't tell a guard that stays as it last was from one that was never
 *   installed. `kept` is what the last version gave back beside `now`, so here both are known
 *
 * .note = a fault whose parser knew what binds is left as it is
 */
export const asMechFaultsBound = (input: {
  faults: MechManifestFault[];

  /** whose file it is */
  of: 'role' | 'mod' | 'repo';

  /** what is sound in the file now */
  now: MechWords;

  /** that, with what its last version adds to it */
  kept: MechWords;
}): MechManifestFault[] => {
  const { now, kept } = input;
  const isTriggKept = (kind: RoleTriggKind): boolean =>
    (kept.triggs?.[kind]?.length ?? 0) > (now.triggs?.[kind]?.length ?? 0);
  const isAnyTriggKept = ROLE_TRIGG_KINDS.some(isTriggKept);
  const isAnySkillKept = Object.keys(kept.skills ?? {}).some(
    (name) => !now.skills?.[name],
  );
  const isBudgetKept = Boolean(kept.budget) && !now.budget;

  return Array.from(input.faults, (fault) => {
    if (fault.binds !== null) return fault;
    const part = asPartOfFault({ fault });
    const isKept = ((): boolean => {
      if (part.of === 'trigg') return isTriggKept(part.kind);
      if (part.of === 'triggs') return isAnyTriggKept;
      if (part.of === 'keeper')
        return Boolean(kept.skills?.[part.name]?.keeper);
      if (part.of === 'skill') return isAnySkillKept;
      return isAnyTriggKept || isAnySkillKept || isBudgetKept;
    })();
    return {
      ...fault,
      binds: isKept
        ? 'what it last had, till it is fixed'
        : BINDS_ANEW[input.of][part.of],
    };
  });
};

type PartOfFault =
  | { of: 'file' | 'group' | 'skill' | 'triggs' }
  | { of: 'keeper'; name: string }
  | { of: 'trigg'; kind: RoleTriggKind };

/**
 * .what = what binds where no last version has the part, by whose file it is
 */
const BINDS_ANEW: Record<
  'role' | 'mod' | 'repo',
  Record<PartOfFault['of'], string>
> = {
  role: {
    file: 'its skills have the budget of this repo alone, and no trigg of it is installed',
    group: 'naught under it binds',
    skill: 'naught that it says of that skill binds',
    keeper: 'it is no keeper, so what it leaves alive is ended',
    triggs: 'no trigg under it is installed',
    trigg: 'it is not installed',
  },
  mod: {
    file: 'the role is as its package has it',
    group: 'that is as its package has it',
    skill: 'that skill is as its package has it',
    keeper: 'that skill is as its package has it',
    triggs: 'each trigg is as its package has it',
    trigg: 'that trigg is as its package has it',
  },
  repo: {
    file: 'this repo has no budget of its own, and forbids no trigg',
    group: 'naught under it binds',
    skill: 'naught under it binds',
    keeper: 'naught under it binds',
    triggs: 'it limits no trigg, and forbids none',
    trigg: 'it is neither limited nor forbidden here',
  },
};

/**
 * .what = which part of its file a fault hides, by its place
 */
const asPartOfFault = (input: { fault: MechManifestFault }): PartOfFault => {
  const { place, answer } = input.fault;
  if (place === '') return { of: 'file' };
  const kind = ROLE_TRIGG_KINDS.find((one) =>
    place.startsWith(`triggs.${one}[`),
  );
  if (kind) return { of: 'trigg', kind };
  if (place === 'triggs' || place.startsWith('triggs.'))
    return { of: 'triggs' };

  // a `keeper` at fault leaves the rest of its skill to bind, so it is never `skipped`
  if (place.startsWith('skills.') && answer === 'ignored')
    return {
      of: 'keeper',
      name: place.slice('skills.'.length, -'.keeper'.length),
    };
  if (place.startsWith('skills.')) return { of: 'skill' };
  return { of: 'group' };
};
