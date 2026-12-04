# rule.require.named-dobjs-over-bags-of-words

> **a novel domain concept gets a name: a declared domain object. never leave it as an inline
> shape on a contract.**

```ts
👎  moments?: Array<{ event: BrainHookEvent; when: 'before' | 'after' }>;
👍  moments?: BrainHookMoment[];
```

## .why

- **a bag of words has no name to say.** a reader, a reviewer, and a log all need a word for the
  concept; an inline shape gives them a paraphrase, and each paraphrase drifts from the next
- **a bag cannot be found.** a grep for the concept finds no declaration, no `.what`, no `.why`
- **a bag cannot grow.** a second field on the shape lands in every copy of it, or in one copy and
  not the others
- **a bag cannot enforce an invariant.** a domain object can refuse construction; an inline type
  cannot

## .the test

> **does this shape name a concept the domain has — one a domain expert would call by a word?**

yes → declare it in `src/domain.objects/`, and name it there. no → it is glue; it may stay inline.

| when… | then… |
|---|---|
| a field on a domain object or a supplier contract has an inline object type | 🔴 the strongest cue. name the concept |
| the same inline shape appears twice | it is a concept; name it once |
| you paraphrase a shape in a comment (`each event × moment`) | the paraphrase is the name you skipped |
| you write `type X = NonNullable<Y['field']>[number]` to reach a shape | the shape wanted a name at its source |

## .the boundary

| a violation | not a violation |
|---|---|
| an inline shape on a domain object or a contract a supplier implements | a procedure's own `(input, context)` and its return, which stay inline (`rule.forbid.io-as-domain-objects`) |
| an inline shape that names a domain concept | a test fixture's local shape |

## .enforcement

- an inline object type on a domain object or supplier contract that names a domain concept = **blocker**

## .see also

- `rule.forbid.io-as-domain-objects` (mechanic) — the inverse bound: procedure i/o stays inline
- `rule.require.domain-discovery-for-term-proposals` (architect) — the word a named dobj needs
