---
from: self
repo: ehmpathy/rhachet
task: dropped. the cause is found, and the build it set off is cured at the writer. temp dirs tests write under `src/` are newer than `dist/.build.stamp`, the `.temp` dirs and their parents included; a suite-run of the credfree skill no longer builds (vision § 1, part a)
hazardous: no
pointless: no
bothersome: no
---
# `build:ifstale` reads stale on a fresh ci build

where: `package.json` `build:ifstale`.

the cause: `find src … -newer dist/.build.stamp` lists the temp files and dirs tests write under `src/`. a `-path '*/.temp/*'` skip misses the `.temp` dir and its parent; a `-type f` filter would miss a renamed source, which keeps its date.
