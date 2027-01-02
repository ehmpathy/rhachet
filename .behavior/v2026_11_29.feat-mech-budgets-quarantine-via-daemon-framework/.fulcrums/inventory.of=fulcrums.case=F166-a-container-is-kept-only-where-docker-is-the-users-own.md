# F166 — a keeper caps a container only where docker is the user's own

- **amended by F331**: the relay is in a node beside the box, so it spends none of the keeper's budget
- **fork**: each keeper probe ran on a rootless docker, whose containers sit under the user's own systemd. the docker most boxes have is
  root's: its containers sit under the system's systemd, where no slice of a user's can be named. what does a keeper do there?
  - (a) refuse the run; (b) run it, and say that the container is outside its budget, as for one that was up before (`case=19` [t5])
- **taken**: (b), and it is written down as an assumption, `a011`, with the fix: `dockerd-rootless-setuptool.sh install`, run as the user. a box
  that lacks ubuntu's `uidmap` package needs it first, and that one install is the box owner's to make
- **how it knows**: `docker info` lists `rootless` among its security options. it is read once per keeper run, before the relay starts
- **rework**: clean — one read, one line of text
- **confidence**: 85%
- **where**: F112; `a011`; criteria 13; blueprint, contract 11 and e
- **verdict**: best-guessed 2026-12-30, from a peer review
