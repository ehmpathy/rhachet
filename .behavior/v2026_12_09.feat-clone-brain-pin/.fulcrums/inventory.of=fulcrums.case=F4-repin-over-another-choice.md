# F4 — `set --pin` over another choice re-pins

- fork: a pinned clone gets `set <other> --pin`. options: (a) allowed, the pin moves; (b) refused, unpin first
- taken: (a). `--pin` is the same explicit owner intent F3 accepts for `unpin`; (b) costs the owner two calls for no guard gain
- rework: clean — one branch flips to a refusal
- confidence: 70%
- where: `1.vision.yield.md` gallery; inventory row #3
- verdict: open
