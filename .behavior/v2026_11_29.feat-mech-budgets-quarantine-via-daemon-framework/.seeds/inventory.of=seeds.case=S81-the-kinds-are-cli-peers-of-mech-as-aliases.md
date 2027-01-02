# S81 — the kinds are cli peers of mech, as aliases

## .said

yes, this sounds good. then rhx roles {socks,hooks,crons,keeps} are all peers and even though they're technically nested under {mech}, mech just declares what is general across all of them -> quarantine and runs. i guess that enables us to have rhx roles skills too right? so we then have `rhx roles {skills,hooks,socks,crons,keeps} as top level peers, along with their parent of {mech} and their peer of {cost}` ?

```
rhx roles cost                      # boot + mechs, per role
rhx roles mech quarantine|ledger    # the run ledger, strikes, quarantines
rhx roles socks get                 # the copies in this tree
rhx roles socks event set|get       # send, and read the sock event ledger
```

yes this sounds good

let's enbrief why although in the domain skills, hooks, socks, crons, keeps are all kinds of mech, in the cli for ergo we keep them peer to mech

i.e., they're aliases

## .settled

on the cli, the five kinds sit as peers of `mech` and `cost` under `rhx roles`. `mech` owns only
what is general across the kinds: quarantine and runs. the domain still nests each kind under
`roles.mech`; the cli peer form is an alias of the nested form, kept for ergonomics. the reason is
enbriefed.

## .landed

| where | what |
|---|---|
| F58 | ruled |
| `domain=roles.mech/define.mech-kinds-are-cli-peers-of-mech.md` | the brief |
| the root catalog `.the verbs`; the sock catalog; `howto.feed-a-sock`; the vision; the views | `rhx roles socks …` |
