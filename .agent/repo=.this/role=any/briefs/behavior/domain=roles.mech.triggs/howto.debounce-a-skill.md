# howto.debounce-a-skill

run a skill when either of two thresholds is crossed: **every 3 minutes, or every 100 brain turns,
whichever comes first**. two mechs, one skill, one lock. no sock, no daemon.

| mech | calls | its job |
|---|---|---|
| hook (`onStop`) | `rhx digest.tick --kind turn` | count the turn; mark the digest due at 100. never composes, so a turn's stop never waits on it |
| cron (every 60s) | `rhx digest.tick --kind clock` | compose if due, or if 3 minutes have passed since the last compose |

both call one skill. it takes a lock, reads a tally file, decides, and writes the tally back. the
lock is the debounce: two calls at once are serial, so a count is never lost and a compose never
runs twice.

## .declare

```ts
// the role's build, in its `mech`
triggs: {
  hook: [
    {
      source: 'hook://brain.onStop',
      filter: null,
      invoke: 'rhx digest.tick --kind turn',
    },
  ],
  cron: [
    {
      source: 'rhx get cron://PT1M --output echo',
      invoke: 'rhx digest.tick --kind clock',
      // covers digest.compose, when it fires
      budget: {
        time: {
          wall: 'PT2M',
        },
      },
    },
  ],
},
```

the hook's invocation sets no budget of its own: it runs under its skill's budget, and its `--kind turn` branch is a count and a
write. the role's generated `mech.yml` lists both, so a consumer sees each trigg and its limits.

## .the skill

```bash
# digest.tick — one decision, under one lock
# the skill's own dir: gitignored, per tree
tally=".agent/.cache/repo=acme/role=digest/skill=digest.tick/tally.json"
mkdir -p "$(dirname "$tally")"
exec 9>"$tally.lock"
flock 9                                          # serial: a turn and a clock never interleave

turns=$(jq -r '.turns // 0' "$tally" 2>/dev/null || echo 0)
firedAt=$(jq -r '.firedAt // 0' "$tally" 2>/dev/null || echo 0)
now=$(date +%s)

if [[ "$KIND" == turn ]]; then                   # the hook: count, never compose
  jq -nc --argjson n "$((turns + 1))" --argjson t "$firedAt" '{turns:$n, firedAt:$t}' > "$tally"
  exit 0
fi

if (( turns >= 100 || now - firedAt >= 180 )); then   # the cron: compose if due
  rhx digest.compose
  jq -nc --argjson t "$now" '{turns:0, firedAt:$t}' > "$tally"
fi
```

## .why no sock, no daemon

- both reporters are mechs rhachet already invokes, so they call the skill directly. a sock earns
  its place only when events come from outside rhachet's own mechs: a webhook, a queue, another clone
- the cron is an os timer; the hook runs inside the brain's own turn. each call is one short invocation
- the count and the last compose time live in a tally file; the lock makes every read and write
  serial. the lock is released when the invocation exits, even when the invocation is killed

## .the catches

- the 100th turn marks the digest due; the next cron tick composes it, within 60s. a role that
  needs it sooner shortens the cron's duration
- the time arm is checked once a minute, so a compose lands 3 to 4 minutes after the last
- the `firedAt` write follows `digest.compose`: a cancelled compose fires again on the next tick,
  never zero times
- the hook's call costs one `rhx` start per turn. the `--kind turn` branch must stay a count and a
  write, never more

⇒ parent: `../domain=roles.mech/catalog.of=mech._.md` · the parts: `../domain=roles.mech.triggs.crons/catalog.of=mech.kind=cron.md`,
`../domain=roles.mech.triggs.hooks/catalog.of=mech.kind=hook.md`
