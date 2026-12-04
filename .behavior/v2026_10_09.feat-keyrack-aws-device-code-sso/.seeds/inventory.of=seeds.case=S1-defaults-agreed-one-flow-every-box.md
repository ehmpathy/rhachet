# S1 — defaults agreed; device code only where no browser can open

## .said

> yeah, agreed. but when will the clone get the device code? does it run it again with the device code?

> and yeah, every box gets one flow, laptops just also get the browser

> actually, yeah, if we have to choose one or other, then use only on headless boxes for device code

> but ideally we can make them equally safe

## .settled

- the two flows cannot be made equally safe: pkce binds a login to the box that asked, device
  code separates them by design. the device-code path narrows the gap in its prompt (F10)

- a robot's unlock prints the link and code, exits 2, and completes on a plain re-run of the same
  command; a terminal with a live reader waits (F9)
- device code runs only where no browser can open. where one can, the login keeps the cli's default
  browser flow (pkce): the browser opens and completes on its own, and the url still prints (F1).
  a laptop cannot have both in one login, so the choice was forced, and the wisher chose this
- no login-mode flag (F2)
- two codes on guided `set` are acceptable for now (F7)

## .landed

- `.fulcrums/inventory.of=fulcrums._.md` — F1, F2, F7, F9 rows
- `1.vision.yield.md` — the contract argv, the outcome world, evaluation, awkward
- `1.vision.experience.case=2.human-unlocks-on-laptop.md`
