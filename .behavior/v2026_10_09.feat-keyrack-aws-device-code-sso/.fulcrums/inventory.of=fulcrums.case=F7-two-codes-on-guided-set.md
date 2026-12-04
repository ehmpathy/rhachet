# F7 — accept two device codes on guided set

**the fork:** (a) keep two logins (temp session, then real profile) and say so in the output ·
(b) remove the second: name the temp sso-session after the final profile once known, or copy the
cached token to the real session's cache key.

**taken:** (a). two approvals complete the flow on a headless box, which is what the wish asks. (b)
writes to `~/.aws/sso/cache` by hand or reshapes the wizard's order, and the aws cli owns that
cache's format.

**rework:** dirty — (b) touches the wizard's sequence and the cache, both with callers and tests
built on the current shape.

**confidence 65%:** two codes in a row is friction a human will notice, and on a relay it doubles
the latency. under F1 it also reaches laptops: today pkce can ride the portal cookie for the second
login, while device-code asks for allow every time — so F1 and F7 should be ruled together. if the wisher reads it as a defect, (b) is a follow-up route — a dream, not this one.

**where:** `setupAwsSsoWithGuide.ts`, `setupAwsSsoProfile.ts`.
