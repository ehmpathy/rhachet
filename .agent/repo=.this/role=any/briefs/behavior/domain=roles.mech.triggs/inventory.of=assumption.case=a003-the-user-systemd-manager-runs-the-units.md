# a003 — the user's systemd manager runs the units

## .claim

on each box that runs a cron or a sock, a clone's too, the user's systemd manager
(`systemd --user`) is live, and linger is enabled for the user, so the manager stays live with no
session open.

## .evidence

- ubuntu runs `systemd --user` for every login session by default (`a001`)
- linger (`loginctl enable-linger`) keeps the manager live with no session open
- a user sets their own linger with no root and no prompt: ubuntu's policy for
  `org.freedesktop.login1.set-self-linger` allows it from any session (read 2026-12-28), so the fix
  below keeps `[i001]`

## .strength

strong on an ubuntu desktop or tmux seat; weak in a container or ci, where no user manager runs;
medium for linger, which a human must enable once

## .blast radius

a cron never ticks, and a sock never wakes; with no linger, both stop at the
last logout

## .on break

surfaced: a bare `rhx init` installs hooks, skips crons and socks, and reports the reason and fix,
exit 0; an explicit ask for crons or socks does the same, exit 0, and the reply names the
absent manager or the absent linger, and the fix (`loginctl enable-linger $USER`) (F59). a manager that is
there and doesn't answer: the init ends soon after, exit 0, and names what is not installed (F229). never a
fallback to a rhachet process (`[i011]`)

## .review-by

2027-06-03
