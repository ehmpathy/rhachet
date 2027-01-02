# a011 — docker is the user's own

## .claim

where a keeper starts a container, docker is rootless and uses systemd for its cgroups. so a container sits under the user's own
systemd, and a slice of the user's can be named as its parent.

## .evidence

- `blackbox/cli/roles.skills.keepers.acceptance.test.ts` runs on such a docker: a container with `--restart always` is limited, struck, and kept shut
  once it is quarantined (F112, F151)
- a root docker puts its containers under the system's systemd, where the user can neither make a slice nor limit one

## .strength

medium: true of a box whose docker is rootless, with a user manager of systemd; not of a stock ubuntu box, nor of a github runner, whose docker is root's

## .blast radius

the kept container has no limit, no strike, and no quarantine that shuts it. the keeper's own invocation is under its budget as ever, and so
is a kept process that is no container

## .on break

surfaced: the invocation goes on, exit 0. it says that the container is outside its budget, and how to set up a rootless docker; the stop says so
once per turn, as for a container that was up before (`case=19` [t5], F166)

## .review-by

2027-05-30
