import { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';

import { getOneBrainAuthHolder } from './getOneBrainAuthHolder';

/**
 * .what = the clone scopes that hold an account for this clone: at its slug, at its serial
 * .why = case=13 — `clone prune` names a dead clone's copy in its plan, and sweeps it on apply
 * .note = only claude holds accounts (F3: the sole auth adapter), so only its holders are read
 * .note = a holder is keyed by its ref alone (F34), so a slug that a kept clone still carries is
 *   that clone's holder too; it is left out, and only the serial's copy is the dead clone's own
 */
export const getAllBrainAuthHoldersOfClone = (input: {
  home: string;
  clone: { serial: string; slug: string | null };
  slugsOfClonesKept: string[];
}): BrainAuthScope[] => {
  // the scopes this clone alone owns: its serial, and its slug unless a kept clone carries it
  const scopesOwn = asCloneScopesOfRefs({ refs: getAllRefsOwnOfClone(input) });

  // those that hold a copy
  return getAllScopesHeld({ home: input.home, scopes: scopesOwn });
};

/**
 * .what = a clone scope per ref
 */
const asCloneScopesOfRefs = (input: { refs: string[] }): BrainAuthScope[] =>
  input.refs.map((ref) => new BrainAuthScope({ kind: 'clone', ref }));

/**
 * .what = the scopes at which a claude holder sits
 */
const getAllScopesHeld = (input: {
  home: string;
  scopes: BrainAuthScope[];
}): BrainAuthScope[] =>
  input.scopes.filter((scope) =>
    isBrainAuthScopeHeld({ home: input.home, scope }),
  );

/**
 * .what = the refs a clone alone owns: its serial always, its slug only when no kept clone wears it
 * .why = F34 — a slug a kept clone still wears is that clone's holder, never the dead clone's
 */
const getAllRefsOwnOfClone = (input: {
  clone: { serial: string; slug: string | null };
  slugsOfClonesKept: string[];
}): string[] => {
  const isSlugOwn =
    input.clone.slug !== null &&
    !input.slugsOfClonesKept.includes(input.clone.slug);
  return isSlugOwn && input.clone.slug
    ? [input.clone.slug, input.clone.serial]
    : [input.clone.serial];
};

/**
 * .what = whether a claude holder sits at this scope
 * .why = only a scope that holds a copy is named in the plan or swept
 */
const isBrainAuthScopeHeld = (input: {
  home: string;
  scope: BrainAuthScope;
}): boolean =>
  getOneBrainAuthHolder({
    home: input.home,
    brain: 'claude',
    scope: input.scope,
  }) !== null;
