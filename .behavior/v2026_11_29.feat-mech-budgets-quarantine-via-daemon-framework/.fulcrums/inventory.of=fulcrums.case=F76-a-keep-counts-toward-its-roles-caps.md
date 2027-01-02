# F76 — a keep counts toward its role's and repo's shared caps

- **fork**: `[i005]` sums "live runs", and a keep is no run. if a keep's node sat outside its role's
  and repo's nodes, kept processes would escape `mech.all`. (a) a keep's node sits under its role's
  node, so its live ram, cores, and pids count toward `mech.all`; (b) keeps sit apart, capped only by
  their own budget
- **taken**: (a). a keep is a mech of its role (`[i006]`), and the role's share of the box is the
  sum of all its mechs, kept or run. a keep counts toward `proc.live` of the role as one live mech
- **rework**: clean — `[i005]` boundary case
- **confidence**: 70% — a long-lived keep takes a share of `mech.all` all day, so a role must price
  its `mech.all` to leave room for its keeps
- **where**: `[i005]`
- **verdict**: best-guessed 2026-12-10, from the second blind review (C6)
