# F3 — the browser capability predicate

**the fork:** (a) a capability check — `$BROWSER` set, or (linux) `$DISPLAY`/`$WAYLAND_DISPLAY`
plus `xdg-open` on PATH, or (darwin) not inside an ssh session · (b) a platform check (ec2 metadata,
`CI`, tty presence).

**taken:** (a), per #499's argument: the predicate's body checks what its name claims. ec2 is one
member of the headless class; a bare-tty laptop and a container are others that a platform check
misses.

**the simpler fork, considered and refused:** (c) no predicate — never pass `--no-browser` and let
the cli's own best-effort open fail quietly on a headless box. refused because aws cli v2 opens via
its bundled python `webbrowser`, which with no display falls back to console browsers (`lynx`,
`w3m`, `www-browser`) when one is on PATH; one of those would take the terminal and hang the
unlock. unverified on a live box — listed under research in the yield.

**rework:** clean — one pure function, unit-tested over an env table.

**confidence 85%:** the darwin-over-ssh leg is the soft spot (`open` exists, yet opens on a console
nobody watches). harm of a miss is low (F2), so the predicate may err.

**where:** a new `isBrowserOpenable` transformer beside the shared operation.
