# F29 — `keep.what` is a regex over the command line, always anchored

- **fork**: the wisher asks that `what` name the process (its executable, or a regex of it), so the
  declaration is checked. (a) the executable, from `/proc/<pid>/exe`; (b) a glob per argv word;
  (c) a regex over the argv joined by single spaces, matched whole (`^…$` implied)
- **taken**: (c)
  - the executable alone cannot tell processes apart: every shell daemon is `/usr/bin/bash`, every
    node server is `node`. the argv carries the file it runs, which is the identity
  - a regex is the pattern form this ecosystem already speaks (`grepsafe --pattern '<regex>'`)
  - an implied anchor keeps a regex honest: `node` matches only a bare `node`, never every node
    process. a loose match must be written loose on purpose (`node .*`)
- **scope of the match**: only leftover roots (a leftover whose parent is not one) must match; a
  descendant of a match rides with it, so a server's workers need no `what` of their own. read once per root at
  the run's exit, from `/proc/<pid>/cmdline` — a fact about a process, never a read of skill text
- **a mismatch**: a leftover root that matches no keep its run names is an orphan, killed and
  struck; the strike names the found command, and any keep of the role it matches that the run
  does not name, so the fix is one entry in `allow.keep`
- **refused at parse**: a `what` that does not compile as a regex
- **rework**: clean — the match is one transformer
- **confidence**: 80%
- **where**: yield point 4 and the `mech.yml` example; `case=7`; `i010`
- **verdict**: superseded by F87: a keep has no `what`. rhachet starts it by its `invoke`, so no pattern
  is needed to tell which process it is
