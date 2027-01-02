# a001 — each seat runs where rhachet can set limits

## .claim

every box that runs a rhachet mech is ubuntu, with cgroup v2 and its `cpu`, `memory`, and `pids` controllers delegated to
the user; and every seat runs inside the tree systemd delegates to that user (`user@<uid>.service`). so rhachet can place
an invocation under its limits with no root. no other host is supported.

## .evidence

- the wisher's scope for this behavior: ubuntu only (S11)
- the commander's box and seat, measured 2026-11-30: kernel `6.8.0-146-generic`; the controllers of `user@1001.service`
  read `cpu memory pids`; the seat reads `…/user@1001.service/tmux-spawn-….scope`
- the probe created, limited, entered, and removed 250 cgroups from that seat, with no root
- linux enforces a socket file's mode on connect (`unix(7)`), so a socket of mode 0600 in a dir of mode 0700 takes only
  its owner (`[i017]`)

## .strength

strong for the host: a declared scope, and ubuntu's default since 21.10. medium for the seat: true where tmux or a
desktop session started it; an ssh login lands in `session-<n>.scope`, outside the tree

## .blast radius

each invocation there has no limit. a quarantine still binds, since a marker needs no cgroup

## .on break

surfaced: the invocation goes on, and its hooks run as ever; its record says `unwatched`. where a budget reaches the invocation, one stderr line names the cause and the fix: the absent
controller, or a seat to start via tmux or `systemd-run --user --scope`. the stop names it once per turn. where none does, naught was
lost, so naught is said (F175). init, enroll,
and boot exit 0 (`rule.forbid.blocks-on-enrollment`)

## .review-by

2027-05-30, or the first time a seat runs on another host
