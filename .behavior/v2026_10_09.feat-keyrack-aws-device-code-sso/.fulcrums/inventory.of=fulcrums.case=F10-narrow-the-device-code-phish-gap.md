# F10 — narrow the device-code phish gap in the prompt

**the fork:** (a) render the link + code alone · (b) also name the box that asked and say to
approve only a code that box just printed · (c) refuse device code entirely unless an org config
allows it.

**taken:** (b).

**why:** device-code phish works by a link the victim did not ask for: an attacker starts their own
login and sends theirs. pkce cannot be phished this way, since its login is bound to the browser on
the box that asked; device code cannot be bound, by design (F1 verdict). what keyrack can add is
provenance the human can check — which box asked, and that it asked just now — plus the extant
post-login check that the approved user is the expected one. (c) would fail the wish on every
headless box.

**sketch:**

```
      ├─ authorize on any device, within 10m
      │  ├─ asked by: grove-7 (this box), just now
      │  ├─ approve only if you expected this code from grove-7
      │  ├─ 🔗 https://…/start/#/device?user_code=BPPH-FGHL
      │  └─ 🔑 BPPH-FGHL
```

**rework:** clean — two lines in one render.

**confidence 70%, and why not higher:** the gap narrows only for a human who reads the lines; a
relayed link in chat carries the same lines an attacker could forge. whether an org can restrict
device code server-side (an IAM Identity Center option) is unverified — `[research]`.

**where:** the shared operation's render, device-code path only.
