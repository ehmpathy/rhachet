# howto.feed-a-sock.example=sqs

github (or slack) events into a tree sock, through a queue you own: naught is lost while the box is
off.

## .provision

declared with declastruct-aws or terraform, in your aws account:

- an sqs queue, with a dead-letter queue (`maxReceiveCount: 5`)
- an api gateway http api, route `POST /github`, integrated straight with sqs `SendMessage`: the body
  as the message body; `X-Hub-Signature-256`, `X-GitHub-Delivery`, `X-GitHub-Event` as message
  attributes. no function code
- github's webhook pointed at the gateway url, with a secret

## .declare

```ts
// the role's build, in its `mech`
triggs: {
  sock: [
    {
      source: 'rhx get sock://github.events --output echo',
      filter: null,
      invoke: 'rhx git.pull.on-event',
    },
  ],
  cron: [
    {
      source: 'rhx get cron://PT1M --output echo',
      invoke: 'rhx github.events.drain',
      // under the 60s tick, so no tick is missed. a minute is the shortest period there is
      budget: {
        time: {
          wall: 'PT50S',
        },
      },
    },
  ],
},
```

the role's generated `mech.yml` lists the sock trigg and the cron, each with its limits.

## .publish

```bash
# github.events.drain — pull, check, send, delete once kept
export AWS_PROFILE=$(rhx keyrack get --key AWS_PROFILE --env prep --value)
SECRET=$(rhx keyrack get --key GITHUB_WEBHOOK_SECRET --env prep --value)

aws sqs receive-message --queue-url "$QUEUE_URL" --wait-time-seconds 20 \
    --max-number-of-messages 10 --message-attribute-names All \
| jq -c '.Messages[]?' | while read -r msg; do
  raw=$(jq -r '.Body' <<<"$msg")
  sig=$(jq -r '.MessageAttributes."X-Hub-Signature-256".StringValue' <<<"$msg")
  calc="sha256=$(printf '%s' "$raw" | openssl dgst -sha256 -hmac "$SECRET" -r | cut -d' ' -f1)"
  [[ "$calc" == "$sig" ]] || continue   # forged: left for the dead-letter queue

  exid="gh:$(jq -r '.MessageAttributes."X-GitHub-Delivery".StringValue' <<<"$msg")"
  kind=$(jq -r '.MessageAttributes."X-GitHub-Event".StringValue' <<<"$msg")
  # exit 0 = kept, repeat, or filtered: naught more is owed, so the message may go
  if jq -nc --arg exid "$exid" --arg kind "$kind" --argjson body "$raw" '{exid:$exid, kind:$kind, body:$body}' \
    | rhx set sock://github.events --what @stdin; then
    aws sqs delete-message --queue-url "$QUEUE_URL" \
      --receipt-handle "$(jq -r .ReceiptHandle <<<"$msg")"
  fi
done
```

## .the catches

- a message never kept returns after the queue's visibility timeout; its retries end in the
  dead-letter queue. watch that queue
- slack posts its events api the same way: verify `X-Slack-Signature` over
  `v0:<timestamp>:<body>`, and take the `exid` from the body's `event_id`
- every credential comes from keyrack at run time, never from `mech.yml` or a dotfile

⇒ parent: `howto.feed-a-sock._.md`
