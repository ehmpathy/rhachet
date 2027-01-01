# i001 — one code per session per box

## .statement

for each sso session on one box, at most one device code is live at a time.
every caller that asks to sign in to that session while the code lives is shown that same code.

## .cases

| case | what is true |
|---|---|
| baseline | a first run starts a code; a re-run shows the same code |
| boundary | two runs start at once on a cold session: one code is minted, both show it |
| boundary | two profiles that name one sso session: one code serves both |
| boundary | the code dies (expired, declined, forgotten by aws): one fresh code follows, and the dead one is shown no more |
| boundary | a peer started a fresh code while this run's ask was out: the peer's code is shown, never this run's |
| boundary | two runs judge one dead record; one drops it and starts a fresh code: the other's drop leaves the fresh code, so it stays the one code shown |
| boundary | a run reaps a stale start claim that a peer already reaped and claimed anew: the fresh claim stands, so no third run mints a second code |

## .why

two live codes for one session ask the sponsor to approve twice, and an approval of the wrong one is lost: the caller waits on a code no one approved, and the sponsor sees a second prompt with no cause.

## .governs

- the device login of an sso session
