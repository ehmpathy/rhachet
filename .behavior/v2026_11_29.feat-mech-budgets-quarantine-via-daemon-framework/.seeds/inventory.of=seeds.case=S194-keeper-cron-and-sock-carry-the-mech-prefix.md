# S194 — keeper, cron, and sock carry the `Mech` prefix

## .said

2026-12-31, on names such as `KeeperBox`, `CronTicksMissedRecord`, and `SockEventRefusedRecord`:

> how come Keeper and Sock and Cron arent prefixed with Mech ? should all be within mech namespace right?

## .settled

- each type, dao, and operation of a keeper, a cron, or a sock has `Mech` in its name, right before that word:
  `MechKeeperBox`, `daoMechKeeperBox`, `asMechCronPeriod`, `MechSockEventRecord`
- `SockEventRecord` keeps its `Record`, as S190 has it, and gets the prefix
- what a person types stays as it is: `keepers get`, `keeper:` in `mech.yml`, `cron://`, `sock://`

## .landed

| what | where |
|---|---|
| what is built | `src/domain.objects/mech/`, `src/domain.operations/mech/{keepers,triggs}/`, `src/access/daos/daoMechKeeperBox/` |
| what is planned | blueprint and roadmap, every name of phases 7 to 9 |
