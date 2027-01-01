---
from: self
repo: ehmpathy/rhachet
task: dropped. the cause is found, and cured elsewhere. temp files that tests write under `src/**/.temp/` are newer than `dist/.build.stamp`; #986 makes `build:ifstale` skip `-path '*/.temp/*'`, and this pull moves the two link tests off `src/` (vision § 1, part d)
hazardous: no
pointless: no
bothersome: no
---
# `build:ifstale` reads stale on a fresh ci build

where: `package.json` `build:ifstale`.

the cause: `execRoleLink.integration` and `execRoleUnlink.integration` write temp files under `src/domain.operations/invoke/link/.temp/`. `find src … -newer dist/.build.stamp` sees them as newer sources.
