# domain.term: source

term.chosen   = source
term.kind     = noun
term.boundary = mech.trigg
term.status   = DECLARED
term.synonyms.forbidden:
- from
- topic
- channel
- stream (what flows in; a sock's source is where it arrives)
- upstream (the outside service; a publisher speaks to it, a source never does)

## .what

**why a trigg runs.** each trigg names one:

| trigg | its source |
|---|---|
| `hook` | the address of a brain event: `hook://brain.onStop` |
| `cron` | the command that gets its ticks: `rhx get cron://PT1H --output echo` |
| `sock` | the command that gets its events: `rhx get sock://github.events --output echo` |

each one is an address or the command that gets its events. a skill left alive on purpose, a keeper, has no source: a
call starts it, as any skill.

a sock's may add `--limit <n>`: one invocation then takes up to n of the events that wait.

where a command yields what fires the trigg, the source is that command, whole
(`rule.require.literal-commands-in-declarations`). what it prints is what the skill reads on stdin.

a sender sets an event into the same address: `rhx set sock://github.events`. the sock it names belongs
to no role, and has one socket per tree. it says where events arrive, never who sends them: rhachet dials no upstream.

## .refs

- `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech/catalog.of=mech._.md`
- `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech.triggs.socks/catalog.of=mech.kind=sock.md`

## .reason

- `term=mech.trigg.source._.choice.reason.md`
