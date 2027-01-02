# i003 — the strike at the count quarantines

## .statement

the third strike of a skill on one trigg inside the strike window quarantines that skill on that trigg in the same act,
for all clones. the window is one hour, or three ticks of the cron where that is longer. no key sets the count or the
window, in a role, a mod, or a repo. the
skill never starts on that trigg again until a `del`; on any other trigg it runs as ever. a run by path from a shell
outside any run is the declared gap (F75). a strike in a clone's own copy of a sock counts for that clone alone.

## .baseline

the third cancel of `eco.burn` within the hour, each by a direct call, quarantines it on `call`; the next
`rhx eco.burn` is refused before its first process starts. `eco.burn` on `cron://PT1H` is not quarantined by it.

## .boundary cases

- the third strike at 59m59s after the first, on a trigg of a 1h window: quarantined
- strikes spaced past the window: never quarantined; old strikes age out
- two third strikes that land at once from two worktrees: one quarantine
- a run already alive when the quarantine lands: it finishes under watch; the next start is refused
- a quarantine record that cannot be read (a hand edit): counts as quarantined, never as clear; the
  refusal names the record and `quarantine del`
- an env var or a caller flag that would skip or redirect the quarantine (an off switch, a moved
  quarantine dir): ignored on a production path; a test seam takes effect only under the test
  harness, and no refusal names one (F69)
- a strike due to quarantine whose record cannot be written (a full disk): the cancel lands; the
  lost quarantine is named at every next start of that skill, with the cause and the fix, until a
  record lands
- an hourly cron: its window is three hours, so three cancelled ticks, one after the other, quarantine it; a `PT5M` cron
  keeps the window of one hour
- a hook in its older form (a bare command, with no `skill://` address): cancelled at its `timeout`, never quarantined
  until its role moves it to an `rhx` call; `rhx init` names it
- a run no budget reaches: never struck, so never quarantined by itself (`[i008]`)
- a sock event whose tries all fail: one strike, at its last try; the quarantine follows at the third such event
  (`[i018]`)

## .break paths

- the count and the quarantine written apart, with a crash between · two writers that each read
  the count as 2 and neither quarantines · a start admitted before the quarantine lands and a second
  start after, both admitted · an env var that skips the check · a quarantine lost to a full disk
  with no word at the next start

## .demo

`case=3` · `case=4` · `case=12` [t4]
