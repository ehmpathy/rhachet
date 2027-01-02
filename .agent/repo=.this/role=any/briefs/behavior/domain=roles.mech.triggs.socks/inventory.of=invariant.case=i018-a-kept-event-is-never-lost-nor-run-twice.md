# i018 — a kept event is never lost, nor run twice

## .statement

each stream has one event ledger per tree, with each event in it once per recipient and a status per trigg. an `exid` is
one per recipient: one text may go to two clones under one `exid`, and `repeat` is read for each recipient.

- **never lost**: an event its sender read as `kept` ends as `served`, or as `failed`, which someone is told of. one that was kept only for a trigg out of view, and that turns out to fit none, is let go: it was owed to no one (F266). so is one whose trigg's filter was edited since, and wants it no more: its author said so (F318). three tries gone wrong are
  `failed`; so is one whose clone exited, `cause: no-recipient` (F187), the last to read that sock or not (F265), and any other whose trigg is gone, `cause: trigg-gone` (F211). none blocks the events behind it
- **never waits in secret**: an event still `kept` 10 minutes after it was set, and that no invocation is at, is told of with why, whatever it waits for (F226)
- **never run twice**: an `exid` the ledger records reads `repeat`, exit 0, and runs naught (F54), save an event that was kept and that no wake ever began: the repeat runs that one, once. the ledger drops only
  done events, oldest first, past its byte limit or its age limit; an `exid` it has dropped is new again

## .baseline

- the box loses power mid-burst: at the next wake, every kept event not yet run is served
- a delivery set on monday and again on tuesday reads `repeat`. a replay six weeks later, once the limit has dropped
  monday's record, reads `kept` and runs

## .boundary cases

- an event that cannot be made durable: refused, never `kept`, so the sender keeps its message
- its skill quarantined before the invocation: it waits as `kept`, and the `del` serves it (F128)
- an invocation that ends by itself with exit 2: the event is `failed`, not tried again, and its recipient is told. any other bad
  exit is tried again, to 3 (F131), each with the next event, init, enroll, or lift of its skill, whichever is first (F51)
- a stream gone quiet, with an event that waits after a bad try, for room, or as its invocation was cut short: 10 minutes after it was set it is still `kept`, and its recipient is told, with why, and with `rhx init` to have
  it served now (F226). one whose skill is quarantined is not told of so: the quarantine is, and its `del` serves it
- an invocation of a hundred events with one bad line, whatever its exit: no try is spent, and they run again in tenths, till the bad one is alone; 99 are
  `served`, and the one bad one has its tries (F182, F202)
- an invocation of a thousand whose every tenth fails too, as where an upstream is down: the split stops. each event has spent one try, and waits for the next wake, which begins with a
  full batch again (F209). where they are at their last try, the ten oldest alone are run by themselves and read `failed`; the rest stay `kept`, their last try unspent, and one invocation
  serves them once the upstream is back (F220)
- an invocation that hangs with no `time.wall`, with events that wait behind it for 10 minutes: they stay `kept`, and each clone that carries the trigg is told (F218). once a wall is written, `rhx init` gives it to that invocation, which ends as the wall runs out (F258): its own event stays
  `kept`, no try is counted, and all of them are served (F227), by the wake that was at work (F234)
- an `--again`, an init, an enroll, or a `quarantine del`, while a wake is at that trigg and past that event: the wake at work looks once more before it ends, and serves it (F234)
- an invocation ended by whoever started it: the event stays `kept`, and no try is counted (F197)
- an invocation ended for a full role or repo: where the invocation itself had more than half of what that sum allows, it is a try gone wrong; else its peers filled it, the event stays `kept`, and
  no try is counted (F206)
- an invocation that is killed: its event stays `kept`, and the next wake, `rhx init`, or boot serves it
- a wake that is killed as its invocation goes on: no one is left to write how that invocation ended, so its event stays `kept`, reads `failed` in no sync meanwhile, and is run again once that invocation is over, never beside it (F292)
- a trigg that goes out of view as its event waits for room: no invocation by its older call; it stays `kept`, no try spent (F293)
- a skill or a role with no room for the invocation, or a watch that says so: the event stays `kept`, and no try is counted (F167). as an invocation there ends, it is asked again. where that invocation was killed, whoever cleans up after it asks (F301)
- a place that frees as a peer's event had a bad try, or was cut short: it wakes the events that wait for room, and no other. so five clones on one sock, a width of two, and a dead credential spend as many tries as a width of five would (F301). so too where an invocation of a hundred went bad and its split found no room midway: what an invocation has had never waits for room, a try spent on it or not
- an event kept back by an invocation of its own that goes on, beside a newer one, for another recipient, that waits for room: a place that frees goes to the newer one, and the older is run as that invocation ends. the same where the older one's skill is quarantined for its clone, or its trigg is out of view (F313)
- a place that frees at the very moment an event is on its way to be written down as in wait for it: the event runs, with no later event needed (F313)
- a new event, as a wake that was sent for room is at work: that wake serves it once that invocation is over, with no later event needed (F307)
- an init, an `--again`, a lift, or a place that frees, as the sock takes no more connections: it is sent again; where none is heard, the first three say so, and the last is made up for as the next wake of that sock ends, or the next invocation there, with no new event needed (F309, F311)
- a poison event: its clone is told, or each clone of the tree where it was for the tree, with the key each try broke (F30)
- an event that `failed`: told at each turn's stop until it is served again with `--again` and runs well, or is dropped with
  `del`. a `del` of an event with an invocation still owed is refused; a dropped one's `exid` still reads `repeat` (F171)
- a trigg that can't be read for a while, or that a checkout has taken out of sight, alone or with its file or its role's whole dir: what it owes stays `kept`, and is served once it is back in view. a new event meanwhile is `kept` for it too, not yet judged, and once it is back it runs
  where it fits, and is let go where it doesn't, as one that was `filtered` (F216, F261, F266). it spends no try, and past 10 minutes it is told of, with what to mend, or both ways out
- a trigg removed, or a stream that no actor reads any more: what it owes is not run, reads `failed`, `cause: trigg-gone`, from the next init on, one while git is midway through a rebase or the like left out (F269), or from the exit of its last carrier, and is told of. `--again` gives it to each installed trigg that
  fits it now, and exits 2 where none does; `del` drops it (F211, F272)
- a trigg whose call was edited: the same trigg. what it owes stays `kept`, and its next wake runs it by the call as it is now, with no init (F272). but where one more of its skill and filter was added or edited too before an init, no one can say which it is: what it owes stays `kept` till that init, then reads `failed`, is told of, and runs by an `--again` (F279)
- two triggs of one skill on one sock, and a line added above them, the two swapped, or one taken out: what each owes stays its own, and is run by no other (F276)
- an event that fits only skills that are quarantined, with a peer's trigg out of view: refused, never `kept`, so its sender has it still (F273)
- a trigg that goes, or a clone that exits, while an invocation is at one of its events: that event stays `kept` till the invocation ends, so no one is told that it failed, and an `--again` of it is refused. an exit 0 is `served`; any other end is `failed`, and told then (F281)
- socks left out on purpose by `rhx init --mechs -socks`, with events owed: the same, `failed`, `cause: trigg-gone`, and told; a `del` settles each, or an `--again` once socks are back (F225)
- a recipient whose events not yet run fill its byte limit: its next set is refused, exit 2, until one completes, and no peer's is (F55)
- a clone that ended, whose served events no new event of its own would age out: the first event of a minute for any recipient of that sock lets go of them too

## .break paths

- `kept` said before the event is durable · a poison event retried for ever, which starves the rest · a try that the end of another try sets off, so an outage feeds itself · an event dropped
  with no one told · an `exid` run twice while its record stands · an event that waits for a clock on a stream gone quiet · one that waits for a cause no one is told of · a role that can't be read taken for one that is gone · an ask to try
  again that comes while a wake is at work, and that no one goes back to · a place given over and over to an event that can't run, as one that could waits

## .demo

`case=15` [t1], [t2]
