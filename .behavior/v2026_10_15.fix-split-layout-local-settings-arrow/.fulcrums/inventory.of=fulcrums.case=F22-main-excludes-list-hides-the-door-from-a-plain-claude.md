# F22 — main's excludes list hides the repo door from a plain claude

## .the fork
main #770 moved the boot into the system prompt and set the excludes list to
`**/.claude/AGENTS.md` · `**/.claude/CLAUDE.md` · `**/CLAUDE.local.md` · `**/.claude/rules/**`.
the rebase met it in `setRepoActorClaudeMdExcludes`, which this branch writes into the tracked
`settings.of.repo.json` of the repo actor.

- A: take main's list as is. an enrolled clone loads its boot from the system prompt, so no door
  doubles it. a plain `claude` reads the same file through the local arrow, so it loads no
  `<repo>/.claude/CLAUDE.md` door and no ambient boot from it
- B: write a repo actor list without the two door globs. a plain `claude` keeps the door, but a
  repo actor clone then loads its boot twice: once from the system prompt and once from the door
- C: a plain `claude` gets its boot by some other path (a SessionStart hook)

## .taken = A, and why
main's list is the source of truth for every clone, and the repo actor's clones are the common
case. B doubles the boot for each of them. F11's portable home globs are gone with it: main's
`**/.claude/CLAUDE.md` is F11's fork A, and #770 made the door's loss harmless for a clone.

## .rework = clean
a separate list for the repo actor file in `setRepoActorClaudeMdExcludes.ts`, or a hook for C. no
caller is hardened against A.

## .confidence = 70%, low because
case=28 asks that a plain `claude` load the repo actor's settings, and it does. whether a plain
`claude` must also load the ambient boot was never stated. A drops it for a plain session.

## .where
`src/domain.operations/init/boots/setRepoActorClaudeMdExcludes.ts` ·
`src/domain.operations/enroll/getClaudeMdExcludesList.ts`

## .verdict
owed — for the wisher at the close.
