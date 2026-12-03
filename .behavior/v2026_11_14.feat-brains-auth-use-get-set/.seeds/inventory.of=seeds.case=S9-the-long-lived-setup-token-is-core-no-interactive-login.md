# S9 — the long-lived setup token is a core requirement; the interactive `/login` is a pain to remove

## .said

> also, does this plan to use long lived (year long) setup tokens rather than the throwaway refresh tokens?
>
> cause that's a big diff to the extant brains auth usage tool knawmean?
>
> ok, so fix the vision
>
> don't be dumb. this a core requirement
>
> otherwise, its practically unuseful
>
> we need the long lived token that we can use
>
> and the interactive /login is not an advantage
>
> that's a pain we suffered through for the poc that we want to eliminate
>
> i told you to skepticize all this [placeholder] already
>
> that was the whole point of your requirement to self skepticize

(commander, chat, 2026-11-23)

## .settled

- the account a scope runs on is a long-lived (year-long) setup token, never a single-use refresh token
- without it the verbs are practically unuseful: a refresh token is single-use, so every holder,
  every read, and every dead clone is a way to lose an account
- `set` never drives the interactive `/login`; that was the poc's pain, and it goes
- the refresh-token model of the rewound vision is replaced, not patched
- the skeptic's pass of S6 should have caught this; the poc's token choice was a how, and it was kept

## .landed

| where | what |
|---|---|
| `1.vision.yield.md` | the model rebuilt on the setup token (F31) |
