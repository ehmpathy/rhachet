---
from: behavior-intent-coverage/i003/nitpick.1
repo: ehmpathy/rhachet
task: null
hazardous: no
pointless: no
bothersome: no
---
# a test of the `--resnap` branch of the credfree skill

🟡 this text will be public, and what is sent cannot be taken back. never a private fact.

where: `.agent/repo=.this/role=any/skills/test.acceptance.credfree.integration.test.ts`.

why not here: the branch is the extant `--updateSnapshot` path that the skill had before this pull. a test of it writes a snapshot into a scratch suite, and that is its own fixture.

- hazardous: no. the branch is used by hand each day
- pointless: no. the fixture is work of its own
- bothersome: no. this pull did not write the branch

shape of the repair: a scratch suite with one snapshot, a run with and a run without `--resnap`.
