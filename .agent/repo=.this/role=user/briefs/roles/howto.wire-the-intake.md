# howto.wire-the-intake

> **a role that needs what the human typed wires `rhachet intake capture` as its Stop hook, and reads
> the intake from its own cursor. it never reads the transcript itself.**

the intake is one record per clone of the human's words. each Stop reads the transcript bytes past
the last offset, once, and keeps each human turn once. every consumer shares that one read (#857).

## .wire the capture

declare it on the role's `onStop`:

```ts
Role.build({
  // ...
  hooks: {
    onBrain: {
      onStop: [
        {
          command: './node_modules/.bin/rhachet intake capture --when hook.onStop',
          timeout: 'PT10S',
        },
      ],
    },
  },
});
```

- `--when hook.onStop` names the caller (`rule.require.when-names-the-caller`). any other value is
  refused, exit 2, at the first Stop, so a misdeclared hook surfaces at once
- call the bin by path, never `npx`: `assertRegistryHooksNoNpx` refuses npx in a role hook
- the capture reads `transcript_path` from the Stop payload on stdin
- a capture that is wired right never exits 2, so it never blocks a stop
- two roles may both wire it. the second capture of one Stop finds no new byte and reads naught

## .declare the marks your role sends

a role that types into a clone (a phone text, a dispatch) declares the prefix its sends open with,
so the intake drops them. a turn that opens on a doubt prefix is kept, tagged `origin doubtful`:

```yaml
# .agent/repo=<repo>/role=<role>/intake.yml
drop:
  - '📞 text from'
doubt:
  - '🦫 '
```

- `drop` is for a send whose sender is certain. a mark you are unsure of goes under `doubt`: a doubtful
  turn is kept and tagged, never lost
- the harness's own injections (`Stop hook feedback:`, `<system-reminder>`, `<task-notification>`,
  slash-command echoes, interrupts) are dropped with no declaration
- a pasted treestruct is kept, tagged doubtful

## .read and ack

```sh
./node_modules/.bin/rhachet intake read --consumer journalist              # every entry past your cursor; moves no cursor
./node_modules/.bin/rhachet intake read --consumer journalist --output json
./node_modules/.bin/rhachet intake ack  --consumer journalist --through <id>   # moves only your cursor
./node_modules/.bin/rhachet intake get                                     # size, and each cursor's unread count
```

- a read moves no cursor. a consumer that crashes mid-read reads the same entries again
- ack the last id you acted on. an id the intake lacks is refused, exit 2; a cursor never goes back

## .where it lives

`<actor dir>/.intake/`, from `CLAUDE_CONFIG_DIR`; else the repo actor's. `RHACHET_INTAKE_DIR` overrides
it (tests). day files are `YYYY-MM-DD.jsonl` (UTC), one entry per line: `{ id, at, text, transcript,
byte, origin? }`. no capture prunes them.

## .cost

an idle Stop costs ~150 ms wall through the bin (node startup), measured 2026-11-29. the bash form #857
measured costs 14–18 ms. wire it on a role that reads the intake, never on every role.

