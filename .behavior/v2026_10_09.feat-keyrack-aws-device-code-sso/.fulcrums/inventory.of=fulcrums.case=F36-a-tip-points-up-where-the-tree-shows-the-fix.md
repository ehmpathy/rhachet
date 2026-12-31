# F36 — a tip points up where the tree above already shows the fix

**the fork:** (a) the result tip repeats the error's full hint (`tip: sso login awaits approval — fix: …`) · (b) an error whose fix the tree above already printed opts in via `isHintShownAbove: true`, and its tip reads `<message> — see above`; the hint stays on the error for `--json` readers.

**taken:** (b).

**why:** the commander asked for a sponsor ask with fewer words and no line past the terminal edge. under (a) the last tip line restated the tree's ask and rerun in one overlong line. the opt-in mirrors `hintAfterRetry`: a metadata flag the cause sets, read by `asKeyrackErroredKeyTip`. a url at the end of a tip moves to a child line (`asKeyrackTipParts`), since its length is unknown.

**rework:** clean — drop the flag from the two causes (`sso login awaits approval`, `aws sso login timed out`) to restore (a).

**confidence 85%:** the metadata flag is a second channel beside the hint; a peer shape (a hint kind) may read clearer later.

**where:** pr #917, the commander's thread on the sponsor ask.

**also, in this round:** main's export-cache cases renumbered to case36–39 so they do not clash with #917's; main's spawn mock in `vaultAdapterAwsConfig.test.ts` ported to the login mock; the blackbox integration snap edited by hand, since the integration tier is refused on this box (absent llm keys) — ci proves it.
