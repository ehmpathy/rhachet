# F6 — one watcher for three invokers, kill by every pid seen

- **fork**: (a) a watcher per invoker (node in `rhx`, bash in the dispatcher, a third in the framework); (b) one bash watcher all three call. and: kill by process group (`detached: true` → `setsid`), by a live tree walk, or by every pid the samples ever saw
- **taken**: (b), and kill by the seen set. one watcher means one law and one cost to price. a process group needs `setsid`, which drops the tty the skill was given, so a skill that prompts breaks; a live tree walk loses a child that double-forks to init (`fleet.asks` does `setsid … & disown`). the seen set keeps each pid with its start tick (`/proc/<pid>/stat` field 22) from the sample that met it, so a reparented child is still killed, and pid reuse is refused by the tick
- **rework**: clean — the watcher is one file behind one call signature
- **confidence**: 75% — a fork born and reparented inside one 0.2s sample escapes the seen set; the land gate (`nohup`, `setsid`, `disown` in a skill body) is the second net for that gap
- **where**: yield `.how it works`; `case=2`, `case=7`
- **verdict**: open
