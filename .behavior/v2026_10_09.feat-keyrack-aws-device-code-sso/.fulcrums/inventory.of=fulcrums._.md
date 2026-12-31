# inventory.of=fulcrums

axis: `case` — one entry per call best-guessed mid-drive. sorted by rework, dirty first.

| case | title | rework | status | confidence |
|---|---|---|---|---|
| F9 | wait on a tty; detach + re-run when no one watches live | dirty | ruled — taken, by the wisher (S1) | 60% |
| F7 | accept two device codes on guided set | dirty | ruled — taken, for now, by the wisher (S1) | 65% |
| F11 | defer the `errored 💥` glyph on a detached login | dirty | resolved — not deferred: three peer lanes and the repo's zero-deferral rule overruled (a); (b) landed | 70% |
| F13 | the login op reads process state at its boundary; decisions take it as input | dirty | open — disputes r4 nitpick.3 | 75% |
| F1 | device-code on every host, pkce retired | clean | ruled — **overruled** by the wisher (S1): device code only where no browser can open; pkce + browser elsewhere | 80% |
| F2 | no cli mode flag | clean | ruled — taken, by the wisher (S1) | 75% |
| F3 | browser capability predicate | clean | open | 85% |
| F4 | wait bound = 10 minutes | clean | open | 70% |
| F5 | prompt renders on stdout, inside the extant tree | clean | open | 80% |
| F6 | name of the one shared operation | clean | open | 70% |
| F8 | structured render over raw passthrough | clean | open | 75% |
| F10 | narrow the device-code phish gap: name the box that asked, approve only an expected code | clean | open | 70% |
| F12 | one named prompt type, shared by the scrape and its three readers | clean | open — disputes r4 nitpick.2 | 85% |
| F14 | the real sso portal call is a byhand playtest, not a per-PR gate | clean | ruled — taken, by the wisher (S2); departs from `rule.forbid.faked-or-quarantined-acceptance` | 60% |
| F15 | the vault's login head and status map stay inline in `triggerSsoLogin` | clean | open — disputes r4 nitpick.3 | 75% |
| F16 | the in-flight dao's writers keep `findsertClaim` and `upsert` | clean | open — disputes r4 nitpick.2 (i003); two rules name the dao verbs two ways | 60% |
| F17 | the seven extant blackbox scenes stay inline in this pr | clean | open — disputes r1 nitpick.1 (i003); dream caught | 70% |
| F18 | the post-spawn poller fault is proven at the transformer grain, not by an op case | clean | open — answers r9 blocker.2 (i004) in part | 80% |
| F19 | a never-approved code is proven at the vault grain, not through `keyrack unlock` | clean | open — answers r10 blocker.3 (i006) in part | 75% |
| F20 | the re-run text travels from the contract into the vault; a typed code gates it | clean | open — disputes r11 scope-leak.1 (i006) | 70% |
| F21 | payload verbs reroute `console.log` to stderr, rather than inject an emit sink | clean | open — disputes r11 scope-leak.2 (i006) | 70% |
| F22 | the sso cli suite runs at the integration tier, since it drives a mock aws cli | clean | open — answers r10 nitpick.10, r11 scope-leak.3 (i006) | 70% |
| F23 | the wrapper that captures the login prompt (vision case=8) ships as a reseed | clean | open — answers r10 nitpick.3 (i006) | 80% |
| F24 | a ctrl-c mid-wait and a cross-flow rejoin rest on the record design, with no case of their own | clean | open — disputes r10 blocker.2 (i007) | 75% |
| F25 | the decomposition and layer asks that name no shipped harm wait for a refactor | clean | open — disputes r11 nitpicks (i007, i008) | 70% |
| F26 | the routine bumps ride along in the pr; this box's clone environment does not | clean | open — disputes r11 scope-leak.3 (i007) | 75% |
| F27 | the three items carried open from i007 name no shipped harm, so they ride as disputes | clean | open — disputes r10 blocker.2, blocker.3 (i008) | 75% |
| F28 | the render polish asks of i008 name no shipped harm, so they wait for a later round | clean | open — disputes r10 nitpicks (i008) | 75% |
| F29 | the i009 asks are latent, low-odds, refactors, or already settled; none names a shipped harm | clean | open — disputes r10, r11 (i009) | 70% |
| F30 | the tip line's raw dim codes on a pipe wait for a pr of their own | clean | open — answers i009 r10 item 4 in part; dream caught | 80% |
| F31 | the `--json` omission's stack waits for a pr of its own | clean | open — found in 5.3 playtest; dream caught | 75% |
| F32 | the unit tests that stub the login seam stay unit tests; the integration suites carry the real boundary | clean | open — disputes 5.3 r009 blocker.2–6, nitpick.1–4 | 75% |
| F33 | the 5.3 i002 asks that name no shipped harm wait; the dropped owner in the re-run is repaired | clean | open — disputes 5.3 i002 r001–r008 save ergo-contract-snapshots b1 | 70% |
| F34 | a no-reader caller keeps watch a 1s grace after the prompt is out, so a login that ends at once reports its true end | clean | open — found on pr #917 ci | 80% |
| F35 | a robot's unlock keeps one poller, the aws cli alone, which ends by its own bound; the poller-free path would lose an approval past ten minutes (#979) | clean | ruled — pr #917 poller thread | 90% |
| F36 | a tip points up (`— see above`) where the tree above already shows the fix; a tip's url sits on its own line | clean | open — pr #917 sponsor-ask thread | 85% |

entries: `inventory.of=fulcrums.case=F$n-$slug.md`, one per row.
