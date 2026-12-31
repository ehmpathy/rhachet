# F154 — a guard's exit is its verdict: 0 allows, 2 denies, any other end denies

- **fork**: `[i016]` said a guard that exits 0 and gives no verdict is denied. does a silent exit 0 deny?
  - (a) yes, as written: a guard must print a decision to allow
  - (b) no: exit 0 allows, exit 2 denies, and any other end is no verdict, so it denies
- **taken**: (b)
- **amended by F222**: 0 allows unless its output asks or denies, by json
- **why**: each guard shipped today allows by a silent exit 0, and that is how claude reads one. under (a), a guard moved to the new
  form with no other change would deny every call it sees. what the rule is for, a guard cut short that lets a command through, is
  still caught: a cancel, a refusal, or a crash each deny
- **one change from today**: a guard that crashes with exit 1 passes the call now. in the new form it denies it
- **the old form** stays as it is: a crash passes, until its role moves it. which form a hook has: where it is declared (F158)
- **rework**: clean — one branch in the dispatcher's merge
- **confidence**: 88%
- **where**: `[i016]`; criteria matrix 7; blueprint, b
- **verdict**: best-guessed 2026-12-30. it amends an approved line, so the wisher is told
