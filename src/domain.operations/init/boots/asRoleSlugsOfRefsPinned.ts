import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';

/**
 * .what = the role slugs a set of refs names, each once, in the refs' order, where a slug
 *   that a linked ref outside the set also ships is pinned as `repo/role`
 * .why = a bare slug expands into every linked ref of that slug (F11). the ambient set is
 *   cast to slugs before a bare enroll and a delta re-derive, so a bare slug would re-admit a
 *   linked ref the ambient set left out: a `.this/<slug>` beside a package role of the same slug,
 *   with the package role ambient alone. the pin keeps the re-derive in step with the render
 *
 * .note = a slug whose every linked ref is in the set stays bare, as `asRoleSlugsOfRefs` says it
 * .note = the pin is a `repo/role` token, which the slug expansion, the delta upsert, and the
 *   focus parse already accept
 * .note = pure transformer — no i/o, deterministic
 */
export const asRoleSlugsOfRefsPinned = (input: {
  refs: RoleLinkRef[];
  refsLinked: RoleLinkRef[];
}): string[] => {
  // pin a slug that a linked ref outside the set also ships
  const tokens = input.refs.map((ref) => {
    const isSlugShared = input.refsLinked.some(
      (linked) =>
        linked.role === ref.role &&
        !input.refs.some(
          (one) => one.repo === linked.repo && one.role === linked.role,
        ),
    );
    return isSlugShared ? `${ref.repo}/${ref.role}` : ref.role;
  });

  // each token once, in the refs' order
  return [...new Set(tokens)];
};
