# rule.require.literal-commands-in-declarations

> **where a command already yields or does what a declaration names, the declaration is that command, whole:
> a reader pastes it into a terminal and gets exactly what the mech gets.**

```ts
// 👎 a name: is it a file, a url, a topic? what arrives?
{
  source: 'github.events',
  invoke: 'git.pull.on-event',
}

// 👍 the command: paste either line and see
{
  source: 'rhx get sock://github.events --output echo',
  invoke: 'rhx git.pull.on-event',
}
```

## .why

- **a name must be explained; a command explains itself.** the reader runs it, or asks it for `--help`
- **one way to say it.** the declaration reuses the cli's own words, so there is no second vocabulary to learn
  or to keep in step
- **it can be tried.** the two lines above join as one pipe, which replays an event by hand:

  ```sh
  rhx get sock://github.events --output echo \
    | rhx git.pull.on-event
  ```

## .how

1. **the whole command**: `rhx` in front, and each flag that changes what comes out (`--output echo`), even
   where a default would do
2. **it must be true.** what the command prints is what the mech receives, byte for byte. if the two differ,
   fix the command, never the claim
3. **one form.** where a command has a short form and a long one, every declaration uses the same one:
   `rhx get sock://…`, never `rhx roles triggs socks event get …`
4. **a want about the command's output is a flag of the command, never a key beside it**: a sock that wants up to
   100 events per run says `--limit 100` in its `source`, never `batch: true` on its entry
5. **a flag that serves only a try by hand stays out**: `--exid gh:7f3e`, which replays one event

## .the test

> **could a reader paste this value into a terminal, and see what the mech sees or does?**

| when… | then… |
|---|---|
| you name what a command can get or run | write the command |
| you add a comment that says what a name refers to | the comment is the command. write it as the value |
| no command yields it: a brain event, a reason to stay up | a plain value: `'onStop'`, `{ reason: '…' }`. never invent a command to fit |
| you could add a command that yields it, true and useful by hand | add it, then declare it: `rhx get cron://PT1H --output echo` prints the tick a cron's run reads |
| rhachet never runs the command itself | allowed, where what it yields is true. say so once, in the field's own doc |
| you would add a key that changes what a command yields (`batch`, `format`, `since`) | 🔴 it is a flag of that command |
| the value is long | that is the price; a reader meets it once |

## .enforcement

- a declared value that names what a command already yields or does, in place of the command = **blocker**
- a command in a declaration that prints aught else than what the mech receives = **blocker**
- a key beside a command that says what one of its flags could = **blocker**
- a flag that changes the output, left to a default = **nitpick**

## .see also

- `domain.terms/term=mech.trigg.source._.choice._.md`, `term=mech.trigg.invoke._.choice._.md` — the two
  fields that follow it
- `rule.require.discoverability`, `rule.require.errors-name-the-fix` (ergonomist) — the same move, on a
  prompt and on an error
