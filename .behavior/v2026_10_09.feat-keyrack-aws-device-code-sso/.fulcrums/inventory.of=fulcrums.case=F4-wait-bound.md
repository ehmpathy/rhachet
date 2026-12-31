# F4 — the wait bound is 10 minutes

**the fork:** (a) keep 3 minutes · (b) 10 minutes · (c) no own bound; trust the cli to exit when the
device code expires.

**taken:** (b). on a headless box the human must notice a relayed message, switch device, sign in,
pass mfa — 3 minutes is tight for that chain (#499 flags it). 10 minutes gives a relayed human
room for that chain. (c) is rejected: a cli that hangs must not hang keyrack — the wish asks for a
bounded wait. if the code expires first, the cli exits on its own and the timeout path still reads
it (`isSsoTimeout` matches "authorization ... expired").

**rework:** clean — one constant.

**confidence 70%:** the code's real life is server-set (`expiresIn` on `StartDeviceAuthorization`,
no value documented), so 10m is a choice, not a mirror of it; a robot that blocks 10 minutes may
hold a hook or a session longer than its caller allows.

**where:** the shared operation's `timeoutMs` default.
