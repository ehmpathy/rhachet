import { ConstraintError } from 'helpful-errors';

import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import type { RoleSlug } from '@src/domain.objects/RoleSlug';
import { getOneRoleSlugNearest } from '@src/domain.operations/roles/getOneRoleSlugNearest';

import { asRepoActorRecordSeed } from './asRepoActorRecordSeed';
import { isRepoActorRecordUncurated } from './isRepoActorRecordUncurated';
import {
  isRoleAlwaysAmbient,
  ROLE_SLUG_ALWAYS_AMBIENT,
} from './isRoleAlwaysAmbient';
import { REPO_ACTOR_ANY_KEPT_HINT } from './REPO_ACTOR_ANY_KEPT_HINT';

/**
 * .what = a role the converge took out of the record, and why
 * .note = `lens` — a `.this` role an uncurated record held, or a role-list replay named, that
 *   the seed omits (it can be restored by
 *   `rhx init +<slug>`); `absent` — a recorded slug no `.this` dir or installed package holds
 */
type RoleDropped = { slug: RoleSlug; cause: 'lens' | 'absent' };

/**
 * .what = a delta that changed naught, and why
 * .note = `ambient` — a `+x` already in the set; `not-ambient` — a `-x` absent from it
 */
type RoleUnmoved = { slug: RoleSlug; cause: 'ambient' | 'not-ambient' };

/**
 * .what = the roles the repo actor record holds after this init, from the record as found
 *         and the `--roles` deltas this init was asked for
 * .why = the one rule of every record write (`define.invariant.repo-actor-record-is-written-only-by-init`):
 *        absent → created from the seed (F2); uncurated → re-seeded once (F7); current → kept,
 *        less any slug that no longer resolves (F6). then the deltas apply: `+x` records,
 *        `-x` drops, an absolute list sets the package slugs (F8, S5, S6)
 *
 * .note = `-any` is refused: `any` is always ambient
 * .note = a `.this` slug an absolute list names is recorded, except on a create or a re-seed,
 *         where the list is a role-list `prepare:rhachet` replay and a hand-named lens drops (F12)
 * .note = the result is sorted and unique, so the record diffs cleanly in a pr
 */
export const asRepoActorRecordNext = (input: {
  record: { roles: RoleSlug[]; rolesCurated: boolean } | null;
  refsLinked: RoleLinkRef[];
  slugsThis: RoleSlug[];
  slugsKnown: RoleSlug[];
  deltas: {
    additions: RoleSlug[];
    subtractions: RoleSlug[];
    absolute: RoleSlug[] | null;
  };
}): {
  roles: RoleSlug[];
  effect: 'CREATED' | 'RESEEDED' | 'UPDATED' | 'FOUND';
  dropped: RoleDropped[];
  added: RoleSlug[];
  removed: RoleSlug[];
  unmoved: RoleUnmoved[];
} => {
  // refuse a removal of `any`: it is the one `.this` role that always boots
  if (input.deltas.subtractions.some((slug) => isRoleAlwaysAmbient({ slug })))
    throw new ConstraintError(
      'role any cannot be removed from the ambient set',
      {
        hint: REPO_ACTOR_ANY_KEPT_HINT,
      },
    );

  // refuse an addition no `.this` dir or installed package holds
  const additionsUnknown = input.deltas.additions.filter(
    (slug) => !input.slugsKnown.includes(slug),
  );
  if (additionsUnknown.length > 0)
    throw new ConstraintError(
      asRoleNotFoundMessage({
        roles: additionsUnknown,
        slugsKnown: input.slugsKnown,
      }),
      {
        roles: additionsUnknown,
        hint: 'a .this role lives at .agent/repo=.this/role=<slug>; a package role ships in an installed rhachet-roles-* package',
      },
    );

  // the base: a created or re-seeded record, or the found one less the slugs that vanished
  const isUncurated = isRepoActorRecordUncurated({ record: input.record });
  const base = asRecordBase({ ...input, isUncurated });

  // apply the deltas over the base
  const rolesAfterAbsolute =
    input.deltas.absolute === null
      ? base.roles
      : [
          ...base.roles.filter((slug) => input.slugsThis.includes(slug)),
          ...input.deltas.absolute.filter(
            (slug) =>
              !input.slugsThis.includes(slug) || base.effect === 'FOUND',
          ),
        ];
  // `any` is always ambient while its dir exists, so every record names it, in every state —
  //   a record created before `role=any` was created catches up on the next init
  const slugsAlways: RoleSlug[] = input.slugsThis.some((slug) =>
    isRoleAlwaysAmbient({ slug }),
  )
    ? [ROLE_SLUG_ALWAYS_AMBIENT]
    : [];
  // a package role linked outside init (`rhx roles link`) is recorded by the next init, as a
  //   seed records it, so the links and the record stay one list (F19). an absolute list is
  //   the whole set, so it adopts naught
  const slugsLinkedAdopted: RoleSlug[] =
    input.deltas.absolute === null
      ? input.refsLinked
          .filter((ref) => ref.repo !== '.this')
          .map((ref) => ref.role)
          .filter((slug) => input.slugsKnown.includes(slug))
      : [];
  const rolesBeforeDeltas = [
    ...slugsAlways,
    ...rolesAfterAbsolute,
    ...slugsLinkedAdopted,
  ];
  const roles = [...new Set([...rolesBeforeDeltas, ...input.deltas.additions])]
    .filter((slug) => !input.deltas.subtractions.includes(slug))
    .sort();

  // the effect names the base, or whether the deltas moved a found record
  const effect = asRecordEffect({
    effectOfBase: base.effect,
    roles,
    record: input.record,
  });

  // a lens hand-named in a role-list replay drops on a create or a re-seed (F12), and is
  //   named beside the command that restores it, as a lens the old record held is
  const lensesHandNamed: RoleDropped[] =
    base.effect === 'FOUND'
      ? []
      : (input.deltas.absolute ?? [])
          .filter((slug) => input.slugsThis.includes(slug))
          .map((slug) => ({ slug, cause: 'lens' as const }));

  // a slug is reported dropped only if the result lacks it — `any`, or a lens a `+x` of this
  //   same init restores, is never named as gone while the record still holds it
  const dropped = [...base.dropped, ...lensesHandNamed]
    .filter(
      (one, index, all) =>
        all.findIndex((other) => other.slug === one.slug) === index,
    )
    .filter((one) => !roles.includes(one.slug))
    .sort((left, right) => left.slug.localeCompare(right.slug));

  // on a found record, name each role this init added or removed; a created or re-seeded
  //   record is a whole new list, so its count alone is reported
  const recordRolesBefore =
    base.effect === 'FOUND' ? (input.record?.roles ?? []) : null;
  const added =
    recordRolesBefore === null
      ? []
      : roles.filter((slug) => !recordRolesBefore.includes(slug));
  const removed =
    recordRolesBefore === null
      ? []
      : recordRolesBefore.filter(
          (slug) =>
            !roles.includes(slug) && !dropped.some((one) => one.slug === slug),
        );

  // on a found record, a `+x` it already named, or a `-x` it never named, changed naught.
  //   .note = judged against the record as found, never the links: init links a `+pkg`
  //     and unlinks a `-pkg` before this converge, so the links already show the delta
  const unmoved: RoleUnmoved[] =
    recordRolesBefore === null
      ? []
      : [
          ...input.deltas.additions
            .filter(
              (slug) =>
                recordRolesBefore.includes(slug) || slugsAlways.includes(slug),
            )
            .map((slug) => ({ slug, cause: 'ambient' as const })),
          ...input.deltas.subtractions
            .filter(
              (slug) =>
                !recordRolesBefore.includes(slug) &&
                !slugsLinkedAdopted.includes(slug) &&
                !input.deltas.additions.includes(slug),
            )
            .map((slug) => ({ slug, cause: 'not-ambient' as const })),
        ];

  return { roles, effect, dropped, added, removed, unmoved };
};

/**
 * .what = the headline of a refused addition: the one slug and its nearest known role, or the
 *         count when several are unknown
 */
const asRoleNotFoundMessage = (input: {
  roles: RoleSlug[];
  slugsKnown: RoleSlug[];
}): string => {
  const [only, ...others] = input.roles;
  if (!only || others.length > 0) return 'role not found';
  const nearest = getOneRoleSlugNearest({
    role: only,
    candidates: input.slugsKnown,
  });
  const suggestion = nearest ? `, did you mean "${nearest}"?` : '';
  return `role "${only}" not found${suggestion}`;
};

/**
 * .what = the record's roles before the deltas apply, by the record's state
 */
const asRecordBase = (input: {
  record: { roles: RoleSlug[]; rolesCurated: boolean } | null;
  refsLinked: RoleLinkRef[];
  slugsThis: RoleSlug[];
  slugsKnown: RoleSlug[];
  isUncurated: boolean;
}): {
  roles: RoleSlug[];
  effect: 'CREATED' | 'RESEEDED' | 'FOUND';
  dropped: RoleDropped[];
} => {
  // absent → create from the seed
  if (input.record === null)
    return {
      roles: asRepoActorRecordSeed({ refsLinked: input.refsLinked }),
      effect: 'CREATED',
      dropped: [],
    };

  // uncurated → re-seed once; each lens the old record held is named
  if (input.isUncurated) {
    const seed = asRepoActorRecordSeed({ refsLinked: input.refsLinked });
    return {
      roles: seed,
      effect: 'RESEEDED',
      dropped: input.record.roles
        .filter(
          (slug) => input.slugsThis.includes(slug) && !seed.includes(slug),
        )
        .sort()
        .map((slug) => ({ slug, cause: 'lens' as const })),
    };
  }

  // current → keep, less each slug that no longer resolves
  const recordRoles = input.record.roles;
  return {
    roles: recordRoles.filter((slug) => input.slugsKnown.includes(slug)),
    effect: 'FOUND',
    dropped: recordRoles
      .filter((slug) => !input.slugsKnown.includes(slug))
      .sort()
      .map((slug) => ({ slug, cause: 'absent' as const })),
  };
};

/**
 * .what = the effect of this converge on the record
 * .why = a created or re-seeded base names itself; a found record is `FOUND` only when the
 *        deltas left its roles as they were and it is already curated, else `UPDATED`
 */
const asRecordEffect = (input: {
  effectOfBase: 'CREATED' | 'RESEEDED' | 'FOUND';
  roles: RoleSlug[];
  record: { roles: RoleSlug[]; rolesCurated: boolean } | null;
}): 'CREATED' | 'RESEEDED' | 'UPDATED' | 'FOUND' => {
  // a created or re-seeded base is the effect
  if (input.effectOfBase !== 'FOUND') return input.effectOfBase;

  // a found record the deltas moved, or one not yet curated, is updated
  const isRolesKept = isRolesSame({
    left: input.roles,
    right: input.record?.roles ?? [],
  });
  if (!isRolesKept || input.record?.rolesCurated !== true) return 'UPDATED';

  // else the record is found as it was
  return 'FOUND';
};

/**
 * .what = whether two role lists list the same slugs in the same order
 */
const isRolesSame = (input: { left: RoleSlug[]; right: RoleSlug[] }): boolean =>
  input.left.length === input.right.length &&
  input.left.every((slug, index) => slug === input.right[index]);
