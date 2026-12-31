# F104 — a role declares the keyrack it keeps, and rhachet owns the one process

- **fork**: the keyrack daemon outlives the run that starts it, so it must be a declared keep. who declares it?
  (a) rhachet core alone, silently, for every role; (b) each role that uses it, as a keep of its own; (c) each role
  declares that it keeps one, and rhachet owns the one process they share
- **today**: the first `rhx keyrack unlock` in any run spawns it detached
  (`spawnKeyrackDaemonBackground`). one lives per login, home, and owner, whatever the worktree or the role
- **taken**: (c), on the wisher's lean (S125):

  ```ts
  keeps: [
    {
      source: {
        reason: 'its skills read github credentials from it',
      },
      invoke: 'rhx keyrack daemon set --owner ehmpath',
    },
  ],
  ```

- **why**: `mech.yml` promises that every process a role may leave alive is a line a consumer reads. (a) breaks that
  promise for the most common one. (b) gives one process as many owners, budgets, and strike counts as it has roles
- **best-guessed within it**

  | point | guess | confidence | why |
  |---|---|---|---|
  | whose process | the skill's or command's owner, never the declarer's: here, rhachet | 90% | one process, one budget, one strike count |
  | a `budget` on a role's entry for it | refused; rhachet ships the budget | 85% | many roles cannot each set it |
  | the call | `rhx keyrack daemon set --owner <owner>`, new: finds the live one, or starts one | 80% | only `daemon prune` exists. the owner is a param, so each owner is a keep of its own, as today |
  | reach | one per login, home, and owner; a role's own keep is one per worktree | 85% | as today; keys are a person's, not a worktree's |
  | `rhx keyrack unlock` in a run | starts it through the same call, outside the run | 80% | a run with a disk cap then never confines the daemon. to prove |
  | a role that uses keyrack and does not say so | still works in a consumer, and is named at boot; refused where authored | 80% | published roles must not break. a role with a `keyrack.yml` and no such keep is easy to find |
  | when the last role that declares it goes | it ends by its own idle timeout, as today | 75% | no role may end what another still uses |
  | a breach | ended and struck like any keep, and three strikes quarantine it | 65% | no mech is exempt; but then every role loses its keys until a trial passes |

- **rework**: clean for roles; the start of the daemon moves inside rhachet
- **confidence**: 85% for the split
- **where**: the keep catalog, `.a shared keep`; the yield, point 4 and `.rollout`; `[i010]`
- **supersedes**: the note that rhachet's core daemons sit out of scope, for the keyrack daemon alone. the clone
  sockets stay out
- **verdict**: the declaration and the quarantine ruled (S125, S127), so long as it goes back into trial with ease
  (F105); the rest of the table best-guessed
- **set aside** (S156): keyrack is out of this work, and its daemon stays as it is today
- **superseded** (S153): a role declares no keep for keyrack; its `keyrack.yml` is the declaration (F116). rhachet starts
  the daemon in a box of its own, outside the caller's run, under a budget rhachet ships
