# domain.term: scope (brain auth)

term.chosen   = scope
term.kind     = noun
term.boundary = brain.auth      # where a brain account is put to use
term.synonyms.forbidden:
- level
- tier
- target

## .what

a **brain auth scope** is where an account is put to use, so that a clone spawned there runs on
it. one of four kinds, nearest first:

| kind | names | holder key |
|---|---|---|
| `clone` | one clone, by its slug or serial (`@:<slug>`) | the ref |
| `tree` | one checkout | sha256 of the checkout path |
| `repo` | every checkout of one repo | sha256 of the git common dir |
| `grove` | the whole box | `grove` |

a spawn reads the nearest scope that holds an account: clone → tree → repo → grove.

```ts
{ kind: 'grove' | 'repo' | 'tree' | 'clone'; ref: string | null }
```

## .the homograph — keyrack's scope is a different concept

`term=scope._.choice._.md` is keyrack's: **what an ask reaches of a repo** (`gitroot` +
`repoManifest`). this one is **where a credential is put to use**. the two never meet in one
contract: keyrack's lives in `keyrack/`, this one in `brain/auth/`, and the type name carries the
boundary (`BrainAuthScope`).

## .refs

- src/domain.objects/BrainAuthScope.ts
- src/domain.operations/brain/auth/account/holder/asBrainAuthScopeFromInput.ts (`--scope grove|repo|tree|@:<slug>`)
- src/domain.operations/brain/auth/account/holder/asBrainAuthScopesNearestFirst.ts
- src/domain.operations/brain/auth/account/holder/isBrainAuthScopeSame.ts
- src/domain.operations/brain/auth/account/setBrainAuthAccountInUse.ts

## .reason

- `term=brain.auth.scope._.choice.reason.md`
