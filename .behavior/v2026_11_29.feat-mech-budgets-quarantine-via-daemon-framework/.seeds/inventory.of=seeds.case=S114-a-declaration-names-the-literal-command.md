# S114 — a declaration names the literal command

## .said

2026-12-29, on a sock's `source`:

> so for source of socks, we should similarly be able to say `rhx sock xyz`? or however we can get from a sock
> already? i.e., the literal cmd the sock will get pulled from? source: 'github.events',

> thats what i'm saying though. the sock GETS the same event that you can GET if you `rhx sock get --sock x
> --limit 1` right?

on what `get` prints:

> yeah, agreed. lets say --format json|echo|cli?

> yeah! --output tree|json|echo

on the rule behind it:

> whats the generalized rule that we can distill from the direction of this source? i.e., that we want to make
> it maximally obvious what the source is via reuse of explicit commands. so source would include the
> --format echo

on whether a sock may choose its format:

> so each sock can specify output format it wants the events given to it in? or what

> or we can just require its --output echo for simplification for now

## .settled

- a sock's `source` is the command that gets the same events, in full:
  `rhx roles socks event get --from-sock github.events --output echo`
- `get` takes `--output tree|json|echo`: the status for a human, the status for a program, or the event itself
- a `source` must say `--output echo`; no sock chooses another, for now
- the rule: where a command already yields or does what a declaration names, the declaration is that command,
  with every flag that matters

## .landed

| what | where |
|---|---|
| the literal source, and the three outputs | F94; F89, F90; `g007`; `term=mech.trigg.source`; the yield, points 0 and 1; each sock sample |
| the rule | `rule.require.literal-commands-in-declarations` |
