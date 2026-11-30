# rule.forbid.term=legacy

> **never write `legacy`. name what a subject lacks, or what it predates, in plain words.**

## .why

`legacy` names no fact. it says "old, and probably bad", and leaves the reader to guess which
trait makes it so: a format no longer written, a record that predates a feature, a path kept for
compat. each of those is a sentence the reader can act on; `legacy` is not.

## .the repairs

| 👎 legacy | 👍 the fact |
|---|---|
| a legacy clone (drift) | a clone with no recorded boot: `unrecorded` |
| the legacy repo actor dir | the repo actor dir under its former name, `actor.via.slug=.default` |
| a legacy manifest entry | a manifest entry written before the `env` and `org` fields |
| legacy behavior | the behavior before `<change>`, named |

## .scope

every new or edited name, comment, brief, log line, and cli output. an extant `legacy` stays until
a change touches it, then is repaired on the way through; no bulk sweep.

## .enforcement

- `legacy` in a new or edited line = **blocker**

## .see also

- upstream: a radio task asks `ehmpathy/rhachet-roles-ehmpathy` to add `legacy` to the mechanic
  term blocklist, so the hook catches it in every repo
