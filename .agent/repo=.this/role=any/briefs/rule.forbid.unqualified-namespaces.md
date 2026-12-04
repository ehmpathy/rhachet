# rule.forbid.unqualified-namespaces

> **a name carries its whole namespace. `BrainHookDispatchEvent`, never `HookDispatchEvent`; never
> a bare `Hook` where a `BrainHook` or a `RoleHook` is meant.**

```ts
👎  export type HookDispatchEvent = …;     // a dispatch event of what?
👍  export type BrainHookDispatchEvent = …;

👎  export const HOOK_DISPATCH = { … };
👍  export const BRAIN_HOOK_DISPATCH = { … };
```

## .why

- **a namespace dropped is a sense dropped.** rhachet has two kinds of hook: a role declares a
  hook; a brain runs one. a bare `Hook` reads as either, so each reader guesses, and two guesses
  drift apart
- **a qualified name sorts with its kin.** `BrainHook`, `BrainHookEvent`, `BrainHookMoment`,
  `BrainHookDispatchRule` list together in an import list and a file tree; `HookDispatchRule` sorts
  elsewhere and hides
- **the qualifier is cheap now and dear later.** a rename across a module costs one sweep today
  and a sweep per consumer once a name is published

## .the test

> **"$name, of WHAT?"**

one answer, and it is in the name → qualified. the answer is only in the folder, the import path,
or the reader's head → add it to the name.

| when… | then… |
|---|---|
| you name a type, a dobj, a constant, an operation, or a file | 🔴 the strongest cue. ask "of what?" first |
| a name starts at the middle of its namespace (`HookDispatch…`, `Moment`) | lead with the root (`BrainHookDispatch…`, `BrainHookMoment`) |
| the folder (`brains/dispatch/`) supplies the qualifier | the folder is not the name. an import site never sees it |
| you rename a symbol | move its file too, since filename === opname (`rhx rename.files.part`) |

## .the boundary

| a violation | not a violation |
|---|---|
| a type, dobj, constant, operation, or file name that drops its namespace root | a local variable inside one procedure |
| a bare `Hook` / `hook` in a contract where a brain hook or a role hook is meant | a name persisted on disk (`hooks.dispatch.manifest`, an author tag), whose rename is a migration |
| | a name a third party owns (`PreToolUse`, a claude settings key) |

## .enforcement

- a contract, dobj, constant, operation, or file name with no namespace root = **blocker**
- a bare `Hook` where a `BrainHook` or a `RoleHook` is meant = **blocker**

## .see also

- `rule.require.boundary-qualified-terms` (learner) — the same law for a term's filename
- `rule.require.treestruct` (mechanic) — `[verb][...noun]`: the noun hierarchy starts at its root
- `rule.require.ubiqlang` (mechanic) — one word, one sense
