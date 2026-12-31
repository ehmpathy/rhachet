# F1 — device-code on every host, pkce retired

**the fork:** (a) `--use-device-code` everywhere, browser open best-effort · (b) pkce where a
browser exists, device-code only where none can open.

**taken:** (a). one flow means one scrape, one render, one test matrix; #430 asks for one command
that works in both contexts with no mode to remember; and on a laptop the url + code still print,
which pkce cannot offer (its url binds to a 127.0.0.1 callback, useless from another device).

**rework:** clean — the argv is built in one place; (b) is one conditional on the F3 predicate.

**confidence 80%, and why not higher:** device-code is the grant most open to phish (an attacker
can send a victim a real aws code). pkce is the stronger grant on a box with a browser. if the
wisher weights that above one-flow simplicity, (b) is right.

**where:** the shared operation's argv.

**verdict — overruled by the wisher (seed S1): (b).** device code only where no browser can open;
the cli's default browser flow (pkce) everywhere else. a laptop cannot have both in one login, so
the choice was forced, and the wisher took the stronger grant where it is available. asked whether
the two could be made equally safe: no — pkce binds the login to the box that asked, and device
code separates them by design. the device-code path narrows the gap instead (F10). consequence:
the F3 predicate now picks the flow, so it errs toward device code on any doubt.
