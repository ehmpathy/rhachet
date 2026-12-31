# F297 — a repo forbids a trigg, as if no role declared it

- **fork**: a repo wants none of its roles on `hook://brain.onTalk`. the shape is ruled by the wisher:

  ```yaml
  # .agent/budget.mech.yml
  triggs:
    hook:
      - source: hook://brain.onTalk
        forbid:
          reason: the lifecycle events do this
  ```

  how does it act?
  - (a) a refusal as each run starts: it binds at once, and each reader has a new case: what a refused event is owed, what a refused guard says
  - (b) each role reads as if it had no entry on that address. all else follows, as for an entry someone took out of a `mech.yml`
- **taken**: (b). one pure operation, `asTriggEntriesUnbanned`, stands where declared entries are read, those under `triggs` and those under `hooks.onBrain` alike
  - a hook goes at the next init, or for a new clone at its enroll. a cron or a sock runs naught from the next wake on, and its unit goes at the next init. what a sock owed reads `failed`, `entry-gone`, and is told; a set after that is `no-sock`
  - **each stop says to run `rhx init` while a banned trigg is still installed.** a trigg that only goes has no word at a stop otherwise, and a ban that no init has run for would look like one that is in force
  - the init's readout has a line per ban: how many entries it left out, with each guard among them by name. `rhx get <address>` and `triggs get` say it is forbidden, and why
  - a role that can't be read keeps what it had, a banned entry too, till it is mended (F230)
- **a ban on `hook://brain.onTool` takes guards off.** F250 refuses that to `--mechs -hooks`, which would do so with no word left behind. this is a tracked file, with a reason, and the init names each guard
- **a `forbid` with no `reason`**, one beside a `budget`, an entry with neither, a source that is unknown, said twice, or under another kind's list: that entry is `skipped`, and named, by the one rule for a broken entry
- **rhachet's own words stay**: the dispatcher prints them at a boot and a stop, and no role declares it
- **the rung**: reuse, of "taken out of a `mech.yml`"
- **rework**: clean · **revoke**: two-way
- **confidence**: 88%; the guards are the part i am least sure of
- **where**: vision, point 1; blueprint, contracts 3, 5, 7, 13, 16, and 17, codepath f; `[i012]`, `[g001]`; usecase 2; matrices 3 and 12
- **verdict**: the shape ruled 2026-12-30; how it acts is best-guessed
