# rule.forbid.raw-id

> **never a bare `id`: not in a field, a flag, a placeholder, a file name, or prose. each identifier is a `slug`, an `exid`, or
> a `uuid`, and the word says who named it.**

```ts
👎  id: string;     // whose name is it? may i read it? may i compose one?
👍  slug: string;   // ours: we composed it
👍  exid: string;   // theirs: stored verbatim, sent back as is
👍  uuid: string;   // no one's: drawn at random, and it says naught
```

## .why

- `id` says only that one can be told from another, which is true of all three. a reader then opens the code to learn whether it may be
  read, composed, or trusted
- two systems meet on one record, and each has an `id`. one of them ends up in the other's lookup, with no error

## .the test

> **who named it?**

| who | word | such as |
|---|---|---|
| we did, from what we know | `slug` | a mech invocation, a skill's name, `org.env.keyName` |
| another system did | `exid` | a brain-cli's session, a github delivery, a 1password item |
| no one: it was drawn at random | `uuid` | a primary key |

a term that names one of the three for its own boundary stays: a clone's `serial` is its uuid (`term=serial`). a count within a set is a
**number**: `[i007]` is a constraint's number.

## .the repairs

| the raw form | the repair |
|---|---|
| `invocation.id` | `invocation.slug` |
| `--id <id>` | a flag named for what it picks, `--invocation <invocation>`; or `--exid <exid>` |
| `messageId`, for another system's message | `exid`, on the object it names |
| "each entry's id", in prose | "each entry's slug" |
| `case=<id>-<slug>.md` | `case=<number>-<slug>.md` |

## .the bound

| a violation | not a violation |
|---|---|
| an `id` of ours, new or in what a change touches | another system's own word, verbatim: a kernel's boot id, a vendor's `resource_id` |
| an api's `id` carried past the boundary under that name | the cast at that boundary: `exid: response.id` |
| | extant code that no change touches: fixed on contact, never by a sweep |

blocker: a bare `id` in a new or touched field, flag, placeholder, file name, or sentence of ours · an `exid` we composed, or a `slug` another
system gave.

⇒ see also: `domain.terms/term=exid._.choice._.md` (the same test, for `exid`, `slug`, and `label`) · `term=serial` · `rule.require.ubiqlang` (mechanic)
