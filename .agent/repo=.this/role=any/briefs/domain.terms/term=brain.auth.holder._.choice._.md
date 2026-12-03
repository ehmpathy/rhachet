# domain.term: holder

term.chosen   = holder
term.kind     = noun
term.boundary = brain.auth      # the copy of a token at one scope
term.synonyms.forbidden:
- bind
- assignment
- pin

## .what

a **holder** is the copy of an account's token kept at one scope, so a spawn there runs on that
account. one file per scope, under the home dir, mode 0600:

```ts
{ scope: BrainAuthScope; email: string; token: string }
```

its peers:

| term | what it names | where |
|---|---|---|
| **parked** account | a token minted by `set`, kept in the keyrack at reach = email | keyrack |
| **holder** | that token copied to one scope by `use` | `~/.rhachet/storage/brains.auth/<brain>/holders/` |

`use` writes a holder; `set` rewrites each holder of a renewed account; `clone prune` and `del`
sweep a holder no spawn will read again (case=13). a holder is never the source of truth: the
parked token is, and one `use` rewrites a lost holder.

## .refs

- src/domain.objects/BrainAuthHolder.ts
- src/domain.operations/brain/auth/account/holder/setBrainAuthHolder.ts
- src/domain.operations/brain/auth/account/holder/getOneBrainAuthHolderNearest.ts
- src/domain.operations/brain/auth/account/holder/getAllBrainAuthHoldersOrphaned.ts
- src/domain.operations/brain/auth/account/holder/delBrainAuthHoldersOfClone.ts

## .reason

- `term=brain.auth.holder._.choice.reason.md`
