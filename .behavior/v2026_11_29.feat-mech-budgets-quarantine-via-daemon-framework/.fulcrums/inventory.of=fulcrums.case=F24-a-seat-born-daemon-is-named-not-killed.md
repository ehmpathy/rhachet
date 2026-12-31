# F24 — a long-lived process born from a seat's own shell tool is named, not killed

- **fork**: a seat's brain-cli runs a shell call outside `rhx` (`nohup x &`). it is no mech, so it
  lives in no run node; it stays in the seat's own node after its call returns. (a) kill it at
  stop; (b) name it at stop with its pid, cmdline, and kill command; (c) ignore it
- **taken**: (b). the find is exact: a process in the seat's node that the seat's own tree no longer
  parents. a kill without a look could end a dev server the human asked the seat to start
- **how it is found**: several seats can share one node (a tmux server's), so the node alone can't say whose it is. each
  clone's children carry `RHACHET_CLONE_SERIAL`. at the first stop of a turn, the gate looks for a process with this
  clone's serial whose line of parents no longer reaches the clone, and which sits in no run's node and no keeper's box
- **rework**: clean — a kill is one more step in the same sweep
- **confidence**: 65% — the wish says unframed daemons are killed; this one is not a mech
- **where**: yield `.what escapes`; q22
- **verdict**: open
