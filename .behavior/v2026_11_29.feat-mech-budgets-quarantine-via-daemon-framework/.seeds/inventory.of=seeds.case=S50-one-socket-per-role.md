# S50 — one socket per role

## .said

ahhhhh ok that's cool. i like it. and are sockets reusable across multiple roles? e.g., what if multiple roles want a github.events.sock; does each need their own? e.g., is .agent/.socks/repo=x/role=y/<name>.sock? probably right? cause we don't even know they'd want the same format

## .settled

each role declares its own socket under its own coordinates; fan-out is the publisher's.

## .landed

| where | what |
|---|---|
| `[i019]` | one socket, one role, one consumer |
