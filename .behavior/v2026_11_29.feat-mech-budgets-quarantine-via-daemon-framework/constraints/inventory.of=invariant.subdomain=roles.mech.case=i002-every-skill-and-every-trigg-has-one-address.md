# i002 — every skill and every trigg has one address

## .statement

each skill and each trigg has exactly one address, a uri whose scheme is its kind. that address names it everywhere: in
a declaration, a flag, a report, a ledger record, a refusal. an address says its owner only where it has one: a skill, or a role's plain command.

| kind | address |
|---|---|
| skill | `skill://repo=<repo>/role=<role>/skill=<skill>` |
| a hook's command that is no skill (F304) | `shell://repo=<repo>/role=<role>/file=<path below the role's dir>`, or `…/call=<hash>` where it runs no one file of its role |
| hook | `hook://brain.onBoot`, `hook://brain.onTool`, `hook://brain.onStop`, `hook://brain.onTalk` |
| cron | `cron://<IsoDuration>`: `cron://PT1H` |
| sock | `sock://<stream>`: `sock://github.events` |

## .baseline

`mechanic.lint` breaches on `hook://brain.onTool`. the strike, the ledger record, the boot notice, and the `quarantine
del` each say `skill://repo=ehmpathy/role=mechanic/skill=mechanic.lint` and `hook://brain.onTool`, letter for letter

## .boundary cases

- a skill's bare name works in a flag where only one role has it; every reply prints the address
- a direct call has no trigg, so no address: a record says `call`
- a keeper is a skill, or a plain command a consumer named one, so it has that one's address and no other
- one file that two hooks run by `bash <file>`: one address, on two triggs
- a plain command that runs no one file of its role, and is edited: another address, so its strikes and its quarantine start over (F304)
- `rhx get <address>` answers for every kind; bare, it shows what runs on it, each one's last outcome, and its quarantines
- the schemes are a closed list: a new kind of trigg has its scheme before it ships
- a trigg's address in a quarantine marker's path is percent-encoded; everywhere else it is written as above

## .break paths

- one name written two ways, in a report and in a file · an address that names an owner where there is none · one address
  for two streams

## .demo

owed: `rhx get` of each kind; one breach whose four reports print the same two addresses
