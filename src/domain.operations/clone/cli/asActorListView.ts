import type { ActorOndisk } from '@src/domain.objects/ActorOndisk';

/**
 * .what = build the `rhx actor list` view — the enrolled identities on disk, as a
 *   human tree and machine data
 * .why =
 *   - a caller (human or machine) discovers WHO is enrolled before it reaches a
 *     clone; this is the identity read (`actor list`), distinct from the run read
 *     (`clone list`)
 *   - tree + data are built from ONE input, so the two views never disagree
 *   - an empty state names the get-started move, so a first run is never a dead end
 *     (rule.require.discoverability). the move differs by cause: a LINKED repo with
 *     no actors says "enroll one"; a NEVER-linked repo (linked=false) says "link
 *     roles first" — else it points the human at `rhx enroll`, which would itself
 *     fail on an unlinked repo. the two empty states are labelled distinctly so the
 *     inaccurate "(no actors enrolled yet)" never shows on an unlinked repo, and the
 *     linked-empty label matches `clone list`'s phrase for one consistent voice
 *     (rule.forbid.snapshot-visual-blemishes)
 *
 * .note = pure: the invoker reads the actors off disk AND probes whether the repo is
 *   linked (impure), then hands both here
 *
 * .note = the exid renders WHOLE (`repo=ambient`, or `hash=` and its 8 chars), so `@<exid>`
 *   copies off the list and re-types by hand (define.address-sigils)
 */
export const asActorListView = (input: {
  actors: ActorOndisk[];
  linked: boolean;
  lenses: string[];
}): {
  tree: string;
  data: { actors: ActorOndisk[]; lenses: string[] };
} => {
  const { actors } = input;

  // .note = deliberate mutation — `lines` is a local tree-render accumulator,
  //         built up then joined; it never escapes this function
  const lines: string[] = ['🎭 actors'];

  // a never-linked repo cannot enroll — name the link fix, not the enroll one
  if (actors.length === 0 && !input.linked) {
    lines.push('   └─ (repo not linked)');
    lines.push('      └─ link roles first with `rhx init --roles <role>`');
    return { tree: lines.join('\n'), data: { actors, lenses: input.lenses } };
  }

  if (actors.length === 0) {
    lines.push('   └─ (no actors enrolled yet)');
    lines.push('      └─ enroll one with `rhx enroll <brain>`');
    return { tree: lines.join('\n'), data: { actors, lenses: input.lenses } };
  }

  actors.forEach((actor, idx) => {
    const last = idx === actors.length - 1;
    const prefix = last ? '   └─' : '   ├─';
    lines.push(
      // roles are shown sorted so the display is deterministic (it matches the
      // sorted roleset the identity hash is derived from) — never incidental order
      `${prefix} @${actor.exid}  brain=${actor.brain}  roles=${[...actor.roles].sort().join(',')}`,
    );

    // the repo actor names each lens beneath its line: a `.this` role it does not boot
    if (actor.exid === 'repo=ambient' && input.lenses.length > 0)
      lines.push(
        ...asLensLines({
          lenses: input.lenses,
          indent: last ? '      ' : '   │  ',
        }),
      );
  });

  return { tree: lines.join('\n'), data: { actors, lenses: input.lenses } };
};

/**
 * .what = the subtree of lenses under the repo actor: each `.this` role it does not boot,
 *         beside the enroll that boots it
 */
const asLensLines = (input: { lenses: string[]; indent: string }): string[] => [
  `${input.indent}└─ lenses, not ambient — enroll by name`,
  ...input.lenses.flatMap((slug, index) => {
    const isLast = index === input.lenses.length - 1;
    return [
      `${input.indent}   ${isLast ? '└─' : '├─'} ${slug}`,
      `${input.indent}   ${isLast ? '   ' : '│  '}└─ rhx enroll claude --roles +${slug}`,
    ];
  }),
];
