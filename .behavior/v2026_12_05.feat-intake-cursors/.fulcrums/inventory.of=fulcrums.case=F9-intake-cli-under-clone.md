# F9 — the intake cli lives under `rhx clone intake`, with get and set

- **fork.** the approved vision named `rhx intake get | read | ack`
  - (a) keep the top-level `intake` verb and its three subverbs
  - (b) nest it under `rhx clone`, beside `list | say | get`, with the house verbs `get` and `set`
- **taken.** (b). the intake belongs to a clone, and `read` / `ack` are synonyms of `get` / `set`
- **rework.** clean: the cli contract only; the ops beneath it are unchanged
- **confidence.** 100% once ruled
- **where.** `1.vision.yield.md` § the cli; `src/contract/cli/`
- **verdict.** ruled by the wisher (S3, S4): `rhx clone intake get [--for <consumer>]` and `rhx clone intake set --as absorbed --for <consumer> [--through <id>]`
