# F28 — the render polish asks of i008 name no shipped harm, so they wait for a later round

**the fork:** (a) in this pr: dedupe the prompt when a batch unlock meets one sso session twice, show time left (or drop `within`) on a rejoined code, snap an aged rejoin · (b) hold the render as it stands.

**taken:** (b).

**why:**
- a second key on one sso session joins the one live poller: one login, one code (case32 proves a single `sso login` across racers). the human approves one code once; a repeat render costs a line, never a wrong approval. the lane grades it unconfirmed
- a rejoined code already carries `asked by: …, Nm ago`, so its age is in front of the human; when the code does expire, the wait ends with the named fix (case34)
- the real `aws` capture is held on F14 and F27
- each is graded `better` by the lane that raised it; the commander's direction for this round: repair only a concern whose shipped harm can be named

**rework:** clean — a render change in `asAwsSsoLoginPromptLines` and one blackbox case each.

**confidence 75%:** the duplicate render, if it appears, may read as noise to a robot that parses the tree.

**where:** `invokeAwsSsoLogin/asAwsSsoLoginPromptLines.ts` · `session/unlockKeyrackKeys.ts` · `blackbox/cli/keyrack.vault.awsIamSso.integration.test.ts`.
