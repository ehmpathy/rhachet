# i025 — every skill and every trigg has one address

## .statement

each skill and each trigg, of every kind, has exactly one address, a uri whose scheme is its kind. that address is
what names it everywhere: in a declaration, a flag, a report, a ledger record, a refusal. two that differ have two
addresses; one never has two.

| kind | address |
|---|---|
| skill | `skill://repo=<repo>/role=<role>/skill=<skill>` |
| hook | `hook://brain.<event>`: `hook://brain.onBoot`, `hook://brain.onTool`, `hook://brain.onStop`, `hook://brain.onTalk` |
| cron | `cron://<IsoDuration>`: `cron://PT1H` |
| sock | `sock://<stream>`: `sock://github.events` |

an address says its owner only where it has one: a skill. an event, a schedule, and a stream belong to no role, so
theirs names none. a keeper is a skill, so it has the skill's address and no other.

## .baseline

- `mechanic.lint` breaches on `hook://brain.onTool`. the strike, the ledger record, the boot notice, and the `quarantine del`
  each say `skill://repo=ehmpathy/role=mechanic/skill=mechanic.lint` and `hook://brain.onTool`, letter for letter

## .boundary cases

- a skill's bare name, `git.repo.bundle`, works in a flag where only one role has it. it is short for the address, and
  every reply prints the address
- a direct call has no trigg, so it has no address: a record says `call`
- two entries that share a skill and a trigg share both addresses, and so their strikes (`[i007]`)
- a new kind of trigg: it has a scheme of its own before it has a declaration
- `rhx get <address>` answers for each of the four. for a cron and a sock it gets their ticks or events
  (`--output echo`). for every kind, bare, it shows what runs on it, each one's last outcome, and its quarantines
- a trigg's address in a quarantine marker's path is percent-encoded; everywhere else it is written as above
- `mech://…`, `sock://repo=…/role=…`, `keep://…`, and every dotted name (`ehmpathy.mechanic.cron.git.repo.bundle`) are
  no address

## .break paths

- a kind named by a bare word while its peers have a uri · one name written two ways, in a report and in a file · an
  address that names an owner where there is none · one address for two streams

## .demo

owed: `rhx get` of each kind; one breach whose four reports print the same two addresses
