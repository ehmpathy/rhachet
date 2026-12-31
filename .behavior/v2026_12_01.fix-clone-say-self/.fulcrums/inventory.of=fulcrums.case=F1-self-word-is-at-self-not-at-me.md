# F1 — the self word is `@self`, on every verb; `@me` is refused on every verb

## .the fork

the wish cites the eco entry `rhachet.beav.feat-clone-make-of-self` (#542), which names the caller's own clone `@me` for `rhx clone make --of`. #907 names it `@self`. the bound: every verb that names the caller's clone reads one address set, so no verb refuses an address another verb accepts.

- (a) `@self` · `@:self` on every verb; `@me` refused on every verb, `make --of` included when it builds; #542 adopts `@self`
- (b) `@me` on every verb; rename the shipped `clone boot --of @self`
- (c) both on every verb, as synonyms

## .the read — has the `@me` contract shipped?

no.

- tree: on `origin/main`, `@me` matches only inside `@mechanic`. `clone make` takes no `--of`; its one action throws `rhx clone make takes an actor address` (`src/contract/cli/invokeClone.ts:39-51`)
- release notes: the 100 latest releases of `ehmpathy/rhachet` (through v1.55.1, 2026-12-01) contain no `@me`, `clone make`, `make --of`, or `of-self`
- #542: OPEN; its body is the task title only — no pr, no branch, no test

`@self` has shipped: `clone boot --of @self` since #770 (v1.55.0), with its help text (`invokeCloneBoot.ts:47-48,71-72`), lookup and refusal (`:176-196`), and clamp (`invokeClone.integration.test.ts:1051-1120`).

## .taken, why

(a). it is the only side that keeps the bound and breaks no shipped contract:

- (a) breaks naught: no verb accepts `@me` today, so its refusal on every verb refuses no address another verb accepts. #542 builds `make --of` on the same parser (`asCloneRef` → `{ by: 'self' }`), so it takes `@self` and refuses `@me` like the rest
- (b) breaks a released flag (`boot --of @self`) for a word no build backs
- (c) keeps the bound, but puts two words on one concept (`rule.forbid.domain-term-synonyms`), and every future self verb inherits both

the bound is enforced by structure, not by care: every verb that names the caller reads the address through the one parser branch, so a verb cannot accept a self word its peers refuse. a unit clamp asserts each verb parses `@self`, `@:self`, and `@me` identically.

the refusal keeps #542's reader one step from the fix: `'@me' is not an address; the clone this process runs in is '@self'`. #542's contract amends to `make --of @self` (caught: `.dream/v2026_12_01.reseed.clone-make-of-takes-at-self.md`).

## .rework, why clean

if the council picks `@me` after all: the parser's self branch gains `@me`, `boot` keeps `@self` as a second word or drops it (a release-noted break), copy and snapshots resnap. no caller in this pr depends on the word beyond those.

## .confidence

90%. the read settled the one doubt the prior call had (whether `@me` rests on a shipped contract); it does not.

## .verdict

the director ruled (2026-12-01): `@self` stands; read whether `@me` shipped, then pick the side that keeps one address set across every verb. read done; (a) taken on that read.
