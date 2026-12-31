# S70 — the skill is the union, and carries its own lock

## .said

and demonstrate the example where we have a skill that needs to debounce and run every 3min ||
100brain-turns. would it simply use both a cron&sock and decide whether either threshold is breached?
still no daemon? demo that in a howto too

why would a sock be the union? why wouldn't the `run` that the hook and cron each invoke be the spot
they both report to?

and it can carry its own mutex lock to debounce easily

## .settled

a hook and a cron each invoke one skill; the skill takes its own lock, reads a mark, and decides. no
sock, no daemon. demoed in a howto.

## .landed

| where | what |
|---|---|
| `domain=roles.mech.triggs/howto.debounce-a-skill.md` | the demo |
| `case=16` | the experience |
| F49 | the mark dir, open |
