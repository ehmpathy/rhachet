# i002 — one ask per interval

## .statement

for each live device code, aws is asked for its token at most once per interval aws set for it, however many callers re-run at once.
a slow-down answer from aws widens the interval for every later ask of that code.

## .cases

| case | what is true |
|---|---|
| baseline | a re-run past the interval asks once |
| boundary | a re-run inside the interval waits out the rest, then asks once |
| boundary | N re-runs at once past the interval: one asks, the rest show the code it learned of |
| boundary | aws asks to slow down: the next ask waits the wider interval |
| boundary | a live reader waits in-process: it asks once per interval until approval or its bound |

## .why

aws answers an ask inside the interval with a slow-down, then throttles the client. a box that asks too often turns a pending approval into a refusal, and the sponsor's approval goes unredeemed.

## .governs

- the device login of an sso session

## .relies on

- `a001-aws-readers-take-the-token-cache-shape` — an approval counts once its token lands where every aws reader looks
