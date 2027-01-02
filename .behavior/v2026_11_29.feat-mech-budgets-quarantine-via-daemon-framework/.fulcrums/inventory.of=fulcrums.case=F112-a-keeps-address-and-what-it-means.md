# F112 — is a keep a trigg, or a label on its skill?

- **fork**
  - (a) a keep stays a trigg: an entry whose `invoke` calls the skill it names
  - (b) a keep is a label on a skill, beside its `budget`: this skill leaves a process alive on purpose
- **the test a design must pass** (S148): `rhx use.testdb` runs `docker compose up -d` and exits. postgres stays up for
  later turns. the keeper must track it, cap it, and end it
- **ruled (b), a keeper under the skill's one budget**, 2026-12-29 (S148, S150, S153). a budget of its own for the keeper
  was weighed, and has no cause: `time.*` ends with the run by its own sense, since it totals a run; `iron.*` and
  `proc.depth` cap what the skill has alive, whether the run still lives or not

  ```yaml
  skills:
    use.testdb:
      keeper:
        reason: tests in later turns share one postgres
      budget:
        time: # the run alone
          wall: 'PT2M'
        iron: # the run, and what it leaves alive
          cpu:
            rate: 'CORE 1'
          ram:
            size: 'GiB 1'
        proc:
          depth: 'TASK 256'
  ```

  its one cost: a skill that builds with 2 GiB and then serves with 200 MiB keeps the 2 GiB cap. two skills part it
- **what the box allows**, with no root, probed 2026-12-29 (`rhx mech.container.probe`; rootless docker, systemd cgroups)

  | question | answer |
  |---|---|
  | where does a detached container land? | in the user's own tree, outside the run's node |
  | can its use be read? | yes: `memory.current`, `cpu.stat` |
  | can one start inside a box of ours, capped first? | yes, and with no compose line: for the run's length rhachet stands in for docker's socket (`DOCKER_HOST`) and names the box as each container is created; the box's ram, cpu, and task caps bind it |
  | does a breach end it? | yes: at 64 MiB the kernel killed it, `oom_kill 1` |
  | can one write end it all? | yes: `cgroup.kill` on the box |
  | does `restart: always` start it again? | yes, unless the box is shut first (`cgroup.max.descendants=0`); then 0 processes stay |
  | a later plain `up -d`, with rhachet out of the way? | the same container: the file has no change, so compose leaves it where it is |
  | a cap put on the container where it landed, a way passed over | the cap is gone once docker restarts the container, so no end lasts |

- **the mechanism, for any supervisor**: rhachet makes one box (a systemd slice) per keeper, per worktree, with the same
  name each time, capped before the run starts. the run is inside it, and so is each process it leaves. whatever lands in
  the box is the kept process. docker is one that fits; `systemd-run --slice` is another. a plain child the skill leaves
  (`npm run dev &`) stays in the run's node, inside that box
- **what it does not cover**
  - a process that still lands outside (another engine, a skill that names docker's socket itself, a bare
    `npm run start:testdb` before any keeper made it): named by the keeper's next run, and at the stop, with a warn; never
    refused, never struck
  - docker that runs as root: the container lands in the system's tree, where no user may write. rhachet says so
  - `iron.disk` on a container: the disk controls ride the run's own processes, not docker's
- **settled, and owed**

  | gap | answer | confidence |
  |---|---|---|
  | no rhachet process lives when a kept process breaches at night, so who writes the strike? | F114 | 80% |
  | what ends a keeper? | `rhx roles skills keepers del --skill use.testdb`; and `rhx init` ends those of a worktree or a role that is gone, as it reaps timers | 85% |
  | does a keeper count toward its role's `budget.sum`? | F115 | 75% |
  | which trigg does its breach strike? | the one that started it | 85% |

- **the other two cases**
  - `dev.server`: a keeper; its process stays in the run's node
  - the keyrack daemon: rhachet core starts it, and no role has a skill for it. it stays as it is, with no budget and
    no strike (S156)
- **what (b) removes**: a `source` that is no source; the refusal of `filter`; a sock that may not invoke a keep; the
  `keep` value of `--trigg`; a fifth scheme; the `RHX_KEEP_SLICE` hand-off. `triggs` then has three kinds, each an
  event that runs a skill
- **rework**: clean — no keeper exists yet
- **confidence**: 90% for (b); 95% for one budget; 85% for the box
- **where**: `[i010]`, `[i015]`, `[i002]`; `RoleTrigg`; the keeper, skill, and mech catalogs; F87, F97, F104
- **verdict**: ruled (b), a keeper under the skill's one budget, 2026-12-29 (S148, S150, S153); reverses S118 and S131
