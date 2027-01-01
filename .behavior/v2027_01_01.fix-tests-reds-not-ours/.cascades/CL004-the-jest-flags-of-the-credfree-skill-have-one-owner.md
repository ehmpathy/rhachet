---
from: arch-hazards-maintenance/i003/nitpick.2
repo: ehmpathy/rhachet
task: null
hazardous: no
pointless: no
bothersome: no
---
# split `test:acceptance:locally` so the jest flags have one owner

🟡 this text will be public, and what is sent cannot be taken back. never a private fact.

where: `package.json` (`test:acceptance:locally`) and `.agent/repo=.this/role=any/skills/test.acceptance.credfree.sh`.

why not here: the skill copies the jest half of that command, and a new flag in one misses the other. the split touches the npm commands that every shard and every human runs, so it wants its own pull and its own ci run.

- hazardous: no. a missed flag shows as a red suite, never as a silent harm
- pointless: no. the split needs a parity check and a ci run to prove it
- bothersome: no. this pull did not add the command

shape of the repair: `test:acceptance:locally:jest` (no build) and `test:acceptance:locally` (`build:ifstale`, then the jest one); the skill calls the jest one.
