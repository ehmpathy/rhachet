# F8: `rhx init --roles +/-` records a `.this` role

- **ruled (S5)** — `rhx init --roles +<.this role>` records it ambient; `-<.this role>` drops it from the
  record. my lean was "out of scope"; the wisher overruled it
- **what changes** — init's `--roles` today looks up package manifests only (`getRolesFoundFromSlugs`), so
  a `.this` slug must be split off before that lookup and checked against the linked `.this` roles (a
  did-you-mean on a miss); `-<.this role>` today throws `cannot be removed` and must instead drop it from
  the record (the role dir itself stays — it is source, never unlinked)
- **the shorthand (S6)** — `rhx init +keyrack` / `rhx init -keyrack`, with no `--roles`, means the same.
  init takes no positional args today (`invokeInit.ts`), so this adds them, as `rhx enroll` already
  takes a bare delta (requirement case 4)
- **`any`** — `-any` is refused: `any` is always ambient (the wish)
- **verdict** — ruled
