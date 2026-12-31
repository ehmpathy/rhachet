# F52 — `ledger` names two records

- **fork**: `ledger` names the mech's cost record (every run, `rhx roles mech ledger`) and a sock's
  event record (every event a stream kept, `rhx get sock://<source>`). one word, two concepts, which
  `rule.forbid.domain-term-ambiguity` forbids in a contract. (a) qualify both by boundary: the cost
  ledger (`roles.mech`) and the event ledger (`roles.mech.triggs.socks`), and say the qualifier wherever
  both could be meant; (b) rename the sock's record (`inbox`, `journal`); (c) leave it, since each
  sits under its own verb root
- **taken**: (a), best-guessed. the wisher named the sock's record a ledger; both are append records
  read for audit, so the genus fits both and the boundary is the differentia. (b) drops the wisher's
  word. (c) leaves a reader who meets "the ledger" in the yield to guess
- **rework**: clean — prose qualifiers; the sock key `ledger.bytes` and the verb `roles mech ledger`
  keep their names
- **confidence**: 65% — a rename may still read clearer; a term cluster for each sense is owed
  (`domain.terms/`)
- **where**: the yield (`.ledger`, `.awkward`); the sock catalog (`.the ledger`)
- **verdict**: ruled 2026-12-03 — two ledgers, two dobjs, each under its own verb root:
  - `RolesMechRunLedger`, the **run ledger**: one record per run and refusal, for cost, strikes, and
    reports. one per box (F122), read by `rhx roles mech ledger`. subdomain `roles.mech.budget.ledger`
  - `RolesMechSockEventLedger`, the **sock event ledger**: one record per event a stream kept, for
    dedupe, status, and history. read by `rhx get sock://<source>` (one by `--exid`, or the latest).
    subdomain `roles.mech.triggs.socks.ledger`

  prose never writes a bare "the ledger" where both could be meant. the sock verb shape
  (`rhx socks event get` for history, or a `rhx socks events ledger` of its own) is best-guessed
