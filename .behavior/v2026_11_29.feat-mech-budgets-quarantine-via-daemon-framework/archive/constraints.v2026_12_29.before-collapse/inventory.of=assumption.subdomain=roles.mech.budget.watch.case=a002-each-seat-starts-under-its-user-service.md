# a002 — each seat starts under its user's `user@<uid>.service`

## .claim

every seat runs inside the cgroup subtree systemd delegates to its user (`user@<uid>.service`), so
rhachet can place a run under its budget without root.

## .evidence

- the commander's seat, measured 2026-11-30: `/proc/self/cgroup` reads
  `/user.slice/user-1001.slice/user@1001.service/tmux-spawn-….scope`
- the probe created, capped, entered, and removed 250 cgroups from that seat, with no root

## .strength

medium: true for a seat started by tmux or a desktop session; an ssh login lands in
`session-<n>.scope`, outside the delegated tree. a run the user manager wakes lands inside it by
construction (`a003`)

## .blast radius

a seat outside the tree cannot place a run under its budget, so each run of it has no limit

## .on break

surfaced: a run started from a seat outside the tree goes on without limits. its record says `unwatched`, one stderr
line names the seat's cgroup and the fix (start the seat via `systemd-run --user --scope`, or via tmux), and the stop
names it once per turn until it is fixed. its hooks run as ever. a quarantine marker still refuses. the enroll and the
boot of that seat never block: `rhx init`, `rhx enroll`, and the brain's boot exit 0 (`rule.forbid.blocks-on-enrollment`)

## .review-by

2027-05-30
