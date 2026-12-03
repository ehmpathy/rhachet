# F12 — the self equality tests compare against the fixture's slug address

## .the fork

two tests compare `--of @self` and `--of @:self` against `--of @:me`. `@:me` is no self form; it is the slug `me` that the fixture clone carries.

options: (1) compare against the serial address · (2) keep the slug address.

## .taken, why

(2). the equality proves that `@self` casts to the same clone as the address that names it, and the tree prints that clone's own address, `@:me`. a serial baseline would print the short serial and prove the same cast. `@:me` parses as the slug `me` (a safe handle, not a self word: `@me` is the refused guess), so the fixture slug and the self forms do not collide. a rename of the fixture slug fails the test loud, at the `toContain('@:me')` assertion beside it.

## .rework, why clean

a fixture slug rename and two arguments; no code depends on it.

## .confidence

75%. the residual is taste on which baseline reads cleaner.
