# seed S1 — avoid the poller, keep the behavior

## .said

> any way to avoid the poller but still get the behavior?
>
> less iron wasted is better

— the wisher, in the review of ehmpathy/rhachet#917 (discussion_r5109457703), on the 1.vision yield of `v2026_10_09.feat-keyrack-aws-device-code-sso`

## .settled

- the goal is fewer processes left alive per login, at zero loss of behavior
- "the behavior" = an approval made while keyrack is not in the room still ends in an unlocked key, and a second caller shares the one code
- a poller-free path that loses an approval made past the device code's life is NOT the same behavior; that is the question #979 says to settle first

## .landed

| where | what |
|---|---|
| `0.wish.md` | the issue #979 that carries this ask |
