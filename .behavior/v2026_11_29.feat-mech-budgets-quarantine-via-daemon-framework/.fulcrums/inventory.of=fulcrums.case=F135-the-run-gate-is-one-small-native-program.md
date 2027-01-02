# F135 — the run gate is one small native program, in two modes

- **fork**: what starts and watches a run? (a) bash in the dispatcher, typescript in `rhx`; (b) bun for both; (c)
  `systemd-run` per run; (d) one native program that both call
- **taken**: (d), written in c, built with gcc, static, shipped beside the `.bc` files as `bin/mech.gate`
  - **start**: `rhx <skill>` hands it the command; it starts the run inside its node
  - **join**: a hook's subshell calls it first; it puts that subshell into the node and stays outside to watch. the rule is
    still sourced, as today
- **why**
  - (a) is two gates that drift, and bash can't wait on a kernel event, so a fork storm would be seen by a poll
  - (b) costs ~25 ms per start, over the 10 ms of F125, ten times per tool call
  - (c) is slower still, and gives no exit reason
  - the disk keys need native code anyway: a seccomp filter and landlock go on inside the run as it starts (`a004`)
- **probed**, `rhx mech.gate.probe` and `rhx mech.gate.hook.probe`, 100 runs each, every cap set:

  | measure | result |
  |---|---|
  | start mode adds | 2.5 to 3.0 ms per run |
  | join mode adds | 4.4 ms to one rule; 15.7 ms to ten at once |
  | start mode, for a hook | 40 ms per rule: each new bash here loads an aliases file first, so a hook joins |
  | a fork past `proc.depth` | all gone in 1.4 ms |
  | an invoker ended by `kill -9` | its run is gone in 2.1 ms |
  | the gate itself ended by `kill -9` | the run goes on; the next run finds its node, and records it `lost` |

- **what follows**
  - policy stays in typescript. the gate reads a flat file, watches, and records. it asks the bun entry to settle only what
    is rare: a strike, a refusal, a marker, a stale flat file
  - where the gate is absent, or built for another cpu, a run goes on `unwatched`, with a warn
  - the build needs gcc; an install never does
- **the cost**: one c file set in a typescript repo, about 900 lines
- **rework**: clean — behind one command line
- **confidence**: 85%
- **amended by F341**: it is written in rust and built by cargo. all else here stands
- **where**: the blueprint, `.the run gate`; F21, F118, F125, F133; `a004`, `a010`
- **verdict**: best-guessed 2026-12-29, probed
