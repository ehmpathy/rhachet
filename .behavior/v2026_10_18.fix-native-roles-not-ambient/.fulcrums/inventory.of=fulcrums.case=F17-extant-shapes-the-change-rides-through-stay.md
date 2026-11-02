# F17: extant shapes this change rides through stay as they are

## .the fork

peer round i001 raised seven concerns on shapes that predate this branch. each sits in a file
the branch edits, but in lines it does not:

| concern | the extant shape | what the branch changed in that file |
|---|---|---|
| r5 b1 | `findsertAgentEphemeralGitignore` and `setRepoActorBrainDir` import peer-domain constants | one gitignore line (the record negation); the ambient refs input |
| r5 b4 | the `findsert*` verb on two gitignore ops | none to the names |
| r5 n1, r4 n4 | gitignore content exported for its test | none to the exports |
| r7 b2 | `setRepoActorBrainDir`'s steps before the gitignore converge run outside one mutex | the render input; the gitignore read |
| r3 n2 | `mkdirSync` inline in `setRepoActorBrainDir` | none to that line |
| r2 n3 | an absent removal target is a silent no-op | the `.this` branch of the target map |

- (a) repair each here: a module move for the constants, a rename across callers, a whole-op
  mutex, a typo report on removal
- (b) leave each as found, and keep this change to the ambient set

## .taken

(b), with two notes on the merits:

- `findsert` is a canonical mutation verb here (`rule.forbid.nonidempotent-mutations` names
  findsert, upsert, delete), so r5 b4 asks one rule to overrule another
- an absent removal target as a no-op is the idempotent remove the op declares; a typo report is
  a new behavior with its own design (what of a slug removed twice?)

each repair is real work that ripples: the constants move touches every gitignore writer, the
rename touches every caller, a whole-op mutex changes the lock grain of the boot sweep. none is
needed for the ambient set to be right, and each would widen a diff the reviewers already
overflow on. under `rule.always.fix-forward-under-scouts-honor` each fails CLEAN.

## .rework

clean. each is a later change with no dependence on this one.

## .confidence

80%. r7 b2 is the one with a real harm (two concurrent inits can interleave), and it was a harm
before this branch too; it earns its own change, not a rider.
