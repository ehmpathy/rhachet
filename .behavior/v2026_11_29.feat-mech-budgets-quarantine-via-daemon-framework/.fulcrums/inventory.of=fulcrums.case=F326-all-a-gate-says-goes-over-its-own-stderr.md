---
rework: clean
revoke: two-way
---
# F326 — all a gate says goes over its own stderr, and what is kept on disk is written by the gate

- **amended by i035**: `spawnSync` ends a child past its `maxBuffer`, 1 MiB where none is given. it is given twice `stderrKept`: half for the skill's last words, half for all else the gate says, which it cuts to that
- **fork**: `rhx` starts its gate by `spawnSync`, and reads what it says from a file it opened. an `rhx` inside a disk fence can open none but in its caller's own dir, where it counts as the caller's bytes: a caller at `'B 0'` would be ended for the words of its callee's gate. and a hook's `stopped`, in the dispatcher's private dir, can't be written from in there, so a guard whose `rhx` we stopped would read as an allow. what then?
  - (a) open those files ahead, outside, and hand them down: node and bun close what they weren't told to keep (F161)
  - (b) leave the runtime dir and the private dir open in each fence: a skill could then fill either, uncounted
  - (c) no file for the words: the gate says them on its own stderr, the pipe `rhx` reads today. and whatever is kept on disk is written by the callee's own gate, which is outside the fence already (F161)
- **taken**: (c)
  - each piece has its name and its length ahead, `verdict`, `say`, or `err`, so a skill's words are never read as a verdict
  - one flag, `--words`, in place of `--say`, `--verdict`, and `--err` for `execMechRun`. the dispatcher reads as it goes, so it keeps two pipes
  - `stopped` is written by the gate, which has that dir by `--under`, before it says the word. `execMechRun` writes it only on a box with no gate, where there is no fence either
- **probed**, `rhx mech.fence.words.probe`, 2026-12-30: inside a fence a file in the runtime dir is `EACCES`; by stderr, node and bun each read exit 7, two verdicts, 1 MiB of a skill's stderr, and a person's line, in some 40 ms, with no file made
- **why not (a), (b)**: each adds a part that has to be right in each fence. (c) takes three files away
- **the rung**: eliminate
- **what it costs**: a small format of pieces, in c and typescript, with one case list
- **amends**: F161, F167, F194, F246, F254
- **confidence**: 95%
- **where**: blueprint, contracts 8, 11, 15, 20, codepaths a and c; `[i016]`
- **verdict**: null
