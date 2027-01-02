# howto.feed-a-sock.example=github

github webhooks into the tree's sock, with no infra: `gh webhook forward`, piped into the sock.

## .declare

```ts
// the role's build, in its `mech`
triggs: {
  sock: [
    {
      source: 'rhx get sock://github.events --output echo',
      // only reviews; null, for every event
      filter: {
        what: 'review',
      },
      invoke: 'rhx git.pull.on-event',
    },
  ],
  // calls the keeper at each boot; the keeper finds what is up
  hook: [
    {
      source: 'hook://brain.onBoot',
      filter: null,
      invoke: 'rhx github.forward',
    },
  ],
},
skills: {
  'github.forward': {
    keeper: {
      reason: "keeps gh's webhook tunnel open, so a review reaches the tree in seconds",
    },
    budget: {
      iron: {
        ram: {
          size: 'MiB 64',
        },
      },
      proc: {
        depth: 'TASK 8',
      },
    },
  },
},
```

the role's generated `mech.yml` lists the sock trigg and the hook under `triggs:`, and the keeper under `skills:`, each
with its limits.

## .publish

the keeper's skill is written as any shell command is: it starts the process in the background, and exits. a second call
finds what is up.

its loop is no poll of github: `gh webhook forward` is a live feed that gives each delivery as it comes. the loop only
connects that feed again after gh drops it, and the `sleep 5` is the wait before it does.

```bash
# github.forward.sh — reconnects by itself when gh drops
pgrep -f 'gh webhook forward' > /dev/null && exit 0   # up already
export GH_TOKEN=$(rhx keyrack get --key GITHUB_TOKEN --env prep --value)

(
  while true; do
    gh webhook forward --repo "$REPO" --events pull_request,pull_request_review,issue_comment \
    | while read -r payload; do
        exid="gh:$(printf '%s' "$payload" | sha256sum | cut -c1-16)"
        kind=$(jq -r 'if .review then "review" elif .comment then "comment" else "pull" end' <<<"$payload")
        jq -nc --arg exid "$exid" --arg kind "$kind" --argjson body "$payload" '{exid:$exid, kind:$kind, body:$body}' \
          | rhx set sock://github.events --what @stdin
      done
    sleep 5
  done
) > /dev/null 2>&1 &
```

## .the catches

- with no `--url`, `gh webhook forward` prints each delivery's body, one per line, and drops its
  headers. the body is the event; the `exid` is its hash, so a redelivery dedupes, and the `kind` is read
  from its shape
- authenticity rests on gh's own connection, authed by the token; no signature to check
- a delivery sent while the kept process is down is lost. where none may be lost, use `example=sqs`
- the kept process starts again on the next boot after a crash or a strike; a role that must recover sooner
  adds a cron that invokes `github.forward` too
- the token needs admin of the repo's hooks: `gh webhook forward` creates a dev hook
- a `gh` without the extension: `gh extension install cli/gh-webhook`

⇒ parent: `howto.feed-a-sock._.md`
