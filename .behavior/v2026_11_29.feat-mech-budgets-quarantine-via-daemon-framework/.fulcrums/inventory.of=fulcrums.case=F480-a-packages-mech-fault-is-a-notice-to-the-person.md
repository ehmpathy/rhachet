---
disputes: repo-rules/i001/nitpick.13
rework: clean
revoke: two-way
confidence: 72%
verdict: reversed
---
# F480: a package's mech fault is a notice to the person

- **the fork:** `rule.forbid.consumers-who-suffer-for-supplier-sins` came with main. it wants a supplier's file named nowhere at a consumer's stop.
  the approved blueprint, and `[i021]`, have a `mech.yml` fault of a package told there as a notice. (a) take the notice out; (b) let it be, and
  ask the rule's owner
- **taken:** (b). no stop is refused for it, and no clone is told. the person at the terminal reads one line
- **why not (a):** the rule was written for what a boot reads, where a bad file costs some text. here the part left out may be a guard, or a cron
  someone waits on. an install under ci tells no one of that, so the stop may be the one place where a person hears that it is off
- reachable: yes. a package with a typo in its `mech.yml`, in a repo that uses it
- rational: no. a package's `mech.yml` is checked by its build, `rhx repo introspect`, so few such faults ever reach a consumer
- relevant: no. the promise at stake is "no consumer is stopped for it", and that one is kept
- baseless: no. `getAllMechNoticesOfFaults` gives it `to: 'person'`, and a notice never refuses
- reckless: no. to take the notice out later is a filter of one line
- orphaned: no. none, since the rule's owner rules on it here
- **what the owner may rule:** if the rule is to cover mechs too, the filter is `owner === 'here'`, and `define.who-a-fault-blocks` loses its
  "as a notice" cells
- **where:** `getAllMechNoticesOfFaults`, `define.who-a-fault-blocks`, `[i021]`
- **verdict:** reversed, to (a). `repo-rules` raised it again in round i004, blockers 2 and 9, and it is conceded: the rule names a warn at a
  consumer's stop beside a refusal, and no one there can mend the file. the reader now takes `owner === 'here'` alone, `rhx init` still names such
  a fault with what binds meanwhile, and `define.who-a-fault-blocks`, `[i020]`, `[i021]`, and the blueprint say so
