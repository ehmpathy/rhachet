# F27 — an allow with no `what` or `why` is refused, in the repo that authors the mech

- **fork**: every `keep:` mech and every `allow.scheduler` needs a `what` (the process to expect)
  and a `why` (the need), else it fails; an `allow.keep` that names no declared keep fails too. which `mech.yml` files does the refusal bind?
  (a) every role's, linked or native: a consumer's `rhx init` fails on a dependency's defect;
  (b) only roles this repo authors (`repo=.this`, or the role package when its own repo runs
  `rhx init`); in a consumer, an incomplete allow is void and shown loudly at boot and stop, so a
  would-be kept process is an orphan, killed and struck
- **taken**: (b). a consumer cannot fix a dependency's `mech.yml` except by a mod, so to fail its
  init would block work on a defect it does not own. the author's own repo fails it, where the fix
  lands. in a consumer the strikes push the author
- **refusal**: at `rhx init` and at each run's parse of `mech.yml`: an allow with no `what` or no
  `why`, or an empty one, is a ConstraintError that names the key and the fix
- **rework**: clean — the scope of one check
- **confidence**: 65% — "this repo authors" may mean another scope
- **where**: yield point 4, q26; S17
- **amended 2026-12-29 (S142)**: no defect fails `rhx init`, in any repo. a package's build fails; a `repo=.this`
  role's defect has an enrolled clone's stop refused; `rhx init` names it and exits 0 (`[i021]`)
- **verdict**: settled by `[i021]`. a keep needs only its `reason`, a label on its skill (F112). a keeper with none
  fails its package's build; elsewhere `rhx init` names it and exits 0. `allow.scheduler` is gone
