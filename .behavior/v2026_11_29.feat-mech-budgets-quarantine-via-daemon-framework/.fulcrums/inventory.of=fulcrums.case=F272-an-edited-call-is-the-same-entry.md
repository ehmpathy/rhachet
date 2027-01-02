# F272 — an edited call is the same entry

- **amended by F279**: but for one edited beside one more of its filter that is new or edited too
- **amended by F276**: an entry is no longer its place in the file. it has an id from its install, and is found again by its call or its filter; an edited filter needs an init
- **fork**: an entry's key had its call in it, so an edit of `--limit` made another entry. F211, F216, F217, F266 and F269 each added a part for that: a word `replaced`, a wake that serves new events by the new call, an init that marks what the old one owed `failed`, a stop that asks for that init. with two edits and no
  init between, or in a paused rebase, an event could be owed to a call that was never installed, and no sync looked at it
  - (a) have the sync judge every key that is still owed
  - (b) write each run under the key that was installed
  - (c) take the call out of the key
- **taken**: (c)
  - an entry whose call or budget was edited is the same entry. its unit stays, no init is asked for, and its next wake runs the call as it is now, for what waited too
  - `replaced`, its notice, and that init's own step are all gone
  - an entry that calls another skill is another entry
  - a wake serves the entries its unit names, and no other, so each owed run is of an entry some unit names. an `--again` gives an event to such entries alone, and exits 2 with `rhx init` named where the only one that fits isn't installed. the sync writes the unit first, and then marks `failed` what no unit names any more; one cut short is finished by the next, which is (a)'s part of the cure
- **a hook is unlike**: its call is in the manifest its dispatcher reads, so an edited one is installed by an init, and the stop says so (F217)
- **the rung**: eliminate. the part this was about was added for an earlier concern, and it could go
- **what it costs**
  - a try at a new call after two gone wrong by the old one is that event's third
- **amends**: F211, F216, F217, F266, F269
- **rework**: clean · **revoke**: two-way
- **confidence**: 88%
- **where**: blueprint, contracts 5, 12, 13 and 16, codepaths d and f; usecases 9 and 10; matrix 8 and 10; `[i012]`, `[i018]`
- **verdict**: best-guessed 2026-12-30, from a peer review
