# F14 — the real sso portal call is a byhand playtest, not a per-PR gate

**the fork:** (a) a real-cli acceptance case in the default gate, keyed by a start url + region in
the test keyrack and in ci secrets · (b) no gate calls a real portal; the real-cli check is a byhand
playtest, and the gate needs no key.

**taken:** (b), ruled by the wisher (S2).

**why (b) can stand:**
- a real portal is required for any real-cli case. measured: a bogus start url is refused at
  `StartDeviceAuthorization` (`InvalidRequestException`), so no key-free real-contract case exists
- every behavior the vision demands is proven without a key: 115 blackbox cases over the fake aws
  cli (detach + re-run, browser box, `get --unlock`, an older cli) and the op's integration cases
- the one thing only a real cli proves — that its prompt words still match the scrape — degrades
  rather than strands when it breaks: the seam-3 fallback shows the cli's raw words under a warn
  line (`invokeAwsSsoLogin.integration.test.ts`, "the raw words pass through, never a silent hang")

**what (b) gives up, stated plainly:** `rule.forbid.faked-or-quarantined-acceptance` holds that
every real-contract test runs in the default gate. (b) departs from it. an aws cli release that
rewords its device-code prompt is not caught before merge; users see raw words with a warn line
until the playtest runs and the scrape is updated. this is a wisher scope call against a repo rule,
and the repo-rules lane may re-raise it; only a human overrule settles that.

**rework:** clean — the removed case was never committed; it is archived whole at
`archive/keyrack.vault.awsIamSso.realcli.acceptance.test.ts.txt`. copy it back, and add the two
keys back to the test manifest and to ci secrets.

**confidence 60%:** the residual is real and the rule is explicit; the fallback bounds the harm.

**where:** `archive/keyrack.vault.awsIamSso.realcli.acceptance.test.ts.txt` (the removed case) ·
`.agent/repo=.this/role=test/keyrack.yml` · `refs/playtest.real-aws-cli-device-code.md`.
