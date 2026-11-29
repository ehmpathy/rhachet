/**
 * .what = the kind a role-relative path belongs to, or null for a path outside every kind
 * .why = a mod may touch briefs, skills and inits; one reader of the prefix, so the plan, the
 *        hook check and the sync never disagree on what a path is
 *
 * .note = a mod's `inits/` files let it ship a hook file (a fast hook, priced in its mech.yml)
 *   with no release of the package role (F15)
 */
export const asRoleResourceKind = (input: {
  path: string;
}): 'briefs' | 'skills' | 'inits' | null => {
  if (input.path.startsWith('briefs/')) return 'briefs';
  if (input.path.startsWith('skills/')) return 'skills';
  if (input.path.startsWith('inits/')) return 'inits';
  return null;
};
