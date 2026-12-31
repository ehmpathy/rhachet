# domain.term: clone.watch

term.chosen   = watch
term.kind     = noun                 # also the verb: the clone watches its transcript
term.boundary = clone
term.synonyms.forbidden:
- tail
- poll               # a poll is the cost the watch exists to avoid
- listener
- monitor
- capture            # v1's word; it copied text out, which the watch never does

## .what

**the clone process's kernel watch (`fs.watch`, inotify) on its brain's transcript dir and on each
episode file it has linked.** on growth it reads the new bytes once, from the lowest live
position, for every cursor (`[i009]`). on a new episode file it runs the extant link election, then
watches the file it won. it lives exactly as long as the clone process (F21); it costs naught while
the clone is idle (`[i010]`).

## .refs

- `src/domain.operations/clone/pty/genBrainCliPtyClone.ts` — the clone process it lives in
- `src/domain.operations/clone/genCloneHistoryLink.ts` — the election it reuses
- `.behavior/v2026_12_05.feat-intake-cursors/1.vision.inventory.of=assumption.subdomain=exchange.watch.case=a003-the-kernel-reports-an-append-to-a-watched-file.md`

## .reason

- `term=clone.watch._.choice.reason.md`
