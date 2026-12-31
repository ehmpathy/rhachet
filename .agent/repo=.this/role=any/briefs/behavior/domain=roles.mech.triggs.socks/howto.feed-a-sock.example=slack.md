# howto.feed-a-sock.example=slack

slack events into the tree's sock, with no infra: socket mode, piped into the sock.

## .declare

```ts
// the role's build, in its `mech`
triggs: {
  sock: [
    {
      source: 'rhx get sock://slack.events --output echo',
      filter: null,
      invoke: 'rhx slack.on-event',
    },
  ],
  // calls the keeper at each boot; the keeper finds what is up
  hook: [
    {
      source: 'hook://brain.onBoot',
      filter: null,
      invoke: 'rhx slack.forward',
    },
  ],
},
skills: {
  'slack.forward': {
    keeper: {
      reason: "keeps slack's socket-mode connection open, so a mention reaches the tree in seconds",
    },
    budget: {
      iron: {
        ram: {
          size: 'MiB 128',
        },
      },
      proc: {
        depth: 'TASK 16',
      },
    },
  },
},
```

the role's generated `mech.yml` lists the sock entry and the hook under `triggs:`, and the keeper under `skills:`, each
with its limits.

## .publish

```bash
# slack.forward.sh — the keeper's skill: it starts one process in the background, and exits
pgrep -f 'slack.forward.js' > /dev/null && exit 0   # up already
export SLACK_APP_TOKEN=$(rhx keyrack get --key SLACK_APP_TOKEN --env prep --value)
node "$SKILLS/slack.forward.js" > /dev/null 2>&1 &
```

```ts
// slack.forward.js — the client reconnects by itself
const client = new SocketModeClient({ appToken: process.env.SLACK_APP_TOKEN });
const set = (event) =>
  execFileSync('rhx', ['set', 'sock://slack.events', '--what', '@stdin'], {
    input: JSON.stringify(event),
  });

client.on('message', async ({ event, ack }) => {
  set({ exid: `slack:${event.channel}:${event.ts}`, kind: event.type, body: event }); // kept first
  await ack(); // then ack, so slack redelivers a lost one
});
await client.start();
```

## .the catches

- socket mode needs no signature check: the connection is outbound tls, authed by the app token
- the `exid` is the message's own `channel:ts`, so a redelivery dedupes
- a message sent while the kept process is down is missed live; a catch-up reads `conversations.history`
  since the last `ts` it set, under the same `exid`s, so the sock's ledger dedupes the overlap

⇒ parent: `howto.feed-a-sock._.md`
